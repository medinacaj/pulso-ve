import { and, desc, eq, gte, inArray, isNotNull, isNull, lte, max, ne, sql } from 'drizzle-orm';
import { db, type DbExecutor } from '@/lib/db/client';
import { aggregatedWindows, engineRuns, incidents, officialUpdates, services } from '@/lib/db/schema';
import { aggregateWindow } from './aggregate';
import { officialSignalEligible, scoreActivity, type WindowActivity } from './anomaly';
import { loadReferences } from './baseline';
import { MIN_CONSECUTIVE_WINDOWS, updateIncidentLifecycle, type ScoredWindow } from './incident-lifecycle';

/** Clave del bloqueo consultivo de PostgreSQL que impide dos ciclos a la vez. */
const ENGINE_LOCK_KEY = 7_285_301;

/** La persistencia mira la ventana actual y las dos anteriores. */
const PERSISTENCE_WINDOWS = 3;

/** Inicio de la ventana más reciente que el motor ha procesado (null si ninguna). */
export async function lastProcessedWindowStart(): Promise<Date | null> {
  const [row] = await db.select({ last: max(engineRuns.windowStart) }).from(engineRuns);
  return row?.last ?? null;
}

export interface EngineCycleResult {
  /** 'busy': otro ciclo en marcha. 'already_processed': solo con skipIfProcessed. */
  outcome: 'processed' | 'busy' | 'already_processed';
  windowStart: Date;
  servicesWithReports: number;
  servicesScored: number;
  incidentActions: { service: string; action: string; confidence: number }[];
}

interface WindowRow extends Omit<WindowActivity, 'distinctStates'> {
  confidence: number;
}

/**
 * Servicios que pueden cambiar en esta ventana: los que tuvieron reportes y los que
 * tienen un incidente abierto (hay que poder cerrarlo). El resto no tiene señal.
 */
async function servicesToScore(tx: DbExecutor, windowStart: Date) {
  const active = tx
    .select({ id: aggregatedWindows.serviceId })
    .from(aggregatedWindows)
    .where(and(eq(aggregatedWindows.windowStart, windowStart), isNull(aggregatedWindows.stateId)));
  const open = tx.select({ id: incidents.serviceId }).from(incidents).where(ne(incidents.status, 'resolved'));
  return tx
    .select({ id: services.id, name: services.name })
    .from(services)
    .where(and(eq(services.active, true), sql`(${services.id} in ${active} or ${services.id} in ${open})`));
}

async function servicesWithOfficialNotice(tx: DbExecutor, ids: string[], windowStart: Date): Promise<Set<string>> {
  const rows = await tx
    .select({
      serviceId: officialUpdates.serviceId,
      publishedAt: officialUpdates.publishedAt,
      verifiedAt: officialUpdates.verifiedAt,
    })
    .from(officialUpdates)
    .where(and(
      inArray(officialUpdates.serviceId, ids),
      isNotNull(officialUpdates.verifiedAt),
      lte(officialUpdates.publishedAt, windowStart),
      gte(officialUpdates.publishedAt, new Date(windowStart.getTime() - 24 * 60 * 60_000)),
    ));
  return new Set(rows
    .filter((r) => officialSignalEligible(r.publishedAt, r.verifiedAt, windowStart))
    .map((r) => r.serviceId));
}

/**
 * Un ciclo del motor para todos los servicios sobre UNA ventana: agrega, puntúa y
 * actualiza incidentes. Todo ocurre en una transacción: si algo falla no queda una
 * ventana a medias y la siguiente ejecución la repite entera. Un bloqueo consultivo
 * evita que dos ejecuciones del cron se solapen.
 */
export async function runEngineCycle(
  windowStart: Date,
  windowMinutes: number,
  {
    skipIfProcessed = false,
    log = () => {},
  }: {
    /** Modo cron: no repetir una ventana que otra ejecución acaba de cerrar. */
    skipIfProcessed?: boolean;
    log?: (line: string) => void;
  } = {},
): Promise<EngineCycleResult> {
  const result: EngineCycleResult = {
    outcome: 'processed', windowStart, servicesWithReports: 0, servicesScored: 0, incidentActions: [],
  };
  log(`→ Ciclo del motor — ventana ${windowMinutes}min, inicio ${windowStart.toISOString()}`);

  await db.transaction(async (tx) => {
    const [lock] = await tx.execute<{ locked: boolean }>(
      sql`select pg_try_advisory_xact_lock(${ENGINE_LOCK_KEY}) as locked`,
    );
    if (!lock?.locked) {
      result.outcome = 'busy';
      return;
    }
    if (skipIfProcessed) {
      const [done] = await tx.select({ at: engineRuns.windowStart }).from(engineRuns)
        .where(eq(engineRuns.windowStart, windowStart)).limit(1);
      if (done) {
        result.outcome = 'already_processed';
        return;
      }
    }

    ({ servicesWithReports: result.servicesWithReports } = await aggregateWindow(tx, windowStart, windowMinutes));

    const run = { windowMinutes, servicesWithReports: result.servicesWithReports, finishedAt: new Date() };
    await tx.insert(engineRuns).values({ windowStart, ...run })
      .onConflictDoUpdate({ target: engineRuns.windowStart, set: run });

    const candidates = await servicesToScore(tx, windowStart);
    if (candidates.length === 0) return;
    const ids = candidates.map((c) => c.id);

    // Ventanas recientes: cuáles se procesaron y qué actividad hubo en ellas.
    const depth = Math.max(PERSISTENCE_WINDOWS, MIN_CONSECUTIVE_WINDOWS);
    const from = new Date(windowStart.getTime() - (depth - 1) * windowMinutes * 60_000);
    const processed = await tx.select({ windowStart: engineRuns.windowStart }).from(engineRuns)
      .where(and(gte(engineRuns.windowStart, from), lte(engineRuns.windowStart, windowStart),
        eq(engineRuns.windowMinutes, windowMinutes)))
      .orderBy(desc(engineRuns.windowStart));
    const recentRows = await tx.select().from(aggregatedWindows).where(and(
      inArray(aggregatedWindows.serviceId, ids),
      gte(aggregatedWindows.windowStart, from),
      lte(aggregatedWindows.windowStart, windowStart),
    ));

    const rows = new Map<string, WindowRow>();
    const statesNow = new Map<string, number>();
    for (const r of recentRows) {
      if (r.stateId === null) rows.set(`${r.serviceId}:${r.windowStart.getTime()}`, r);
      else if (r.windowStart.getTime() === windowStart.getTime()) {
        statesNow.set(r.serviceId, (statesNow.get(r.serviceId) ?? 0) + 1);
      }
    }

    const references = await loadReferences(tx, ids, windowStart, windowMinutes);
    const officialNotices = await servicesWithOfficialNotice(tx, ids, windowStart);

    for (const service of candidates) {
      const at = (start: Date) => rows.get(`${service.id}:${start.getTime()}`);
      const current = at(windowStart);
      const reference = references.get(service.id);
      const score = current && reference
        ? scoreActivity(
            { ...current, distinctStates: statesNow.get(service.id) ?? 0 },
            [1, 2].map((n) => at(new Date(windowStart.getTime() - n * windowMinutes * 60_000))?.weightedReports ?? 0),
            reference,
            officialNotices.has(service.id),
          )
        : { anomalyScore: 0, confidence: 0 }; // sin reportes en esta ventana

      if (current) {
        await tx.update(aggregatedWindows).set(score)
          .where(and(eq(aggregatedWindows.serviceId, service.id), eq(aggregatedWindows.windowStart, windowStart)));
      }
      result.servicesScored++;

      const recent: ScoredWindow[] = processed.map((p) => ({
        windowStart: p.windowStart,
        confidence: p.windowStart.getTime() === windowStart.getTime()
          ? score.confidence
          : at(p.windowStart)?.confidence ?? 0,
      }));
      const { action } = await updateIncidentLifecycle(
        tx, service.id, windowStart, score.confidence, current?.uniqueReporters ?? 0, windowMinutes, recent,
      );
      if (action !== 'none') {
        result.incidentActions.push({ service: service.name, action, confidence: score.confidence });
      }
    }
  });

  if (result.outcome === 'busy') log('  otra ejecución del motor está en marcha; no se hace nada');
  else if (result.outcome === 'already_processed') log('  ventana ya procesada por otra ejecución');
  else {
    log(`  ${result.servicesWithReports} servicios con reportes, ${result.servicesScored} evaluados`);
    if (result.incidentActions.length === 0) log('  sin cambios de estado en incidentes');
    for (const a of result.incidentActions) log(`  ${a.service}: ${a.action} (confianza ${a.confidence.toFixed(1)})`);
  }
  return result;
}
