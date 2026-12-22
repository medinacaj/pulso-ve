import { and, eq, gt, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { DbExecutor } from '@/lib/db/client';
import { aggregatedWindows, engineRuns, incidents, services } from '@/lib/db/schema';
import { getCaracasWeekdayHour } from './time-bucket';
import { median, medianAbsoluteDeviation } from './robust-stats';

const LOOKBACK_DAYS = Number(process.env.BASELINE_LOOKBACK_DAYS ?? 90);
const DAY_MS = 24 * 60 * 60_000;

/** Muestras a partir de las cuales el día de la semana concreto es fiable por sí solo. */
export const MIN_WEEKDAY_SAMPLES = 15;

/**
 * Tope de lo que un incidente descuenta de la referencia. Una falla no debe volverse
 * "lo habitual", pero un nivel más alto que dura más de un día sí es el nuevo nivel.
 */
export const MAX_INCIDENT_EXCLUSION_MS = DAY_MS;

export interface Reference {
  /** 'weekday_hour': mismo día y hora. 'hour': misma hora de cualquier día (poco historial). */
  scope: 'weekday_hour' | 'hour';
  median: number;
  /** MAD, nunca 0. */
  dispersion: number;
  sampleSize: number;
}

export interface ReferenceSample {
  weekday: number;
  value: number;
}

/**
 * Referencia habitual a partir de las ventanas anteriores de la misma hora. Con
 * pocas semanas de historial, el día concreto tiene muy pocas muestras (4 por
 * semana): se usa la misma hora de todos los días hasta reunir MIN_WEEKDAY_SAMPLES.
 */
export function chooseReference(samples: readonly ReferenceSample[], weekday: number): Reference {
  const sameDay = samples.filter((s) => s.weekday === weekday);
  const useWeekday = sameDay.length >= MIN_WEEKDAY_SAMPLES;
  const values = (useWeekday ? sameDay : samples).map((s) => s.value);
  const m = median(values);
  return {
    scope: useWeekday ? 'weekday_hour' : 'hour',
    median: m,
    dispersion: medianAbsoluteDeviation(values, m) || 1,
    sampleSize: values.length,
  };
}

export interface IncidentPeriod {
  startedAt: Date;
  endedAt: Date | null;
}

/** ¿Cae la ventana dentro de un incidente (incluida la ventana elevada previa a su apertura)? */
export function duringIncident(windowStart: Date, periods: readonly IncidentPeriod[], windowMinutes: number): boolean {
  const t = windowStart.getTime();
  return periods.some(({ startedAt, endedAt }) => {
    const from = startedAt.getTime() - windowMinutes * 60_000;
    const cap = startedAt.getTime() + MAX_INCIDENT_EXCLUSION_MS;
    const to = Math.min(endedAt?.getTime() ?? cap, cap);
    return t >= from && t < to;
  });
}

/**
 * Referencia de cada servicio para la ventana indicada. Solo cuentan ventanas
 * realmente procesadas (`engine_runs`), anteriores a la evaluada, de la misma
 * duración, posteriores al alta del servicio y fuera de incidentes.
 */
export async function loadReferences(
  tx: DbExecutor,
  serviceIds: readonly string[],
  windowStart: Date,
  windowMinutes: number,
): Promise<Map<string, Reference>> {
  if (serviceIds.length === 0) return new Map();
  const ids = [...serviceIds];
  const since = new Date(windowStart.getTime() - LOOKBACK_DAYS * DAY_MS);
  const { weekday, hour } = getCaracasWeekdayHour(windowStart);

  const runs = await tx
    .select({ windowStart: engineRuns.windowStart })
    .from(engineRuns)
    .where(and(
      gte(engineRuns.windowStart, since),
      lt(engineRuns.windowStart, windowStart),
      eq(engineRuns.windowMinutes, windowMinutes),
      sql`extract(hour from ${engineRuns.windowStart} at time zone 'America/Caracas') = ${hour}`,
    ));

  const activity = await tx
    .select({
      serviceId: aggregatedWindows.serviceId,
      windowStart: aggregatedWindows.windowStart,
      weighted: aggregatedWindows.weightedReports,
    })
    .from(aggregatedWindows)
    .where(and(
      inArray(aggregatedWindows.serviceId, ids),
      isNull(aggregatedWindows.stateId),
      gte(aggregatedWindows.windowStart, since),
      lt(aggregatedWindows.windowStart, windowStart),
      sql`extract(hour from ${aggregatedWindows.windowStart} at time zone 'America/Caracas') = ${hour}`,
    ));

  const periods = await tx
    .select({ serviceId: incidents.serviceId, startedAt: incidents.startedAt, endedAt: incidents.endedAt })
    .from(incidents)
    .where(and(
      inArray(incidents.serviceId, ids),
      lt(incidents.startedAt, new Date(windowStart.getTime() + windowMinutes * 60_000)),
      or(isNull(incidents.endedAt), gt(incidents.endedAt, since)),
    ));

  const serviceRows = await tx
    .select({ id: services.id, createdAt: services.createdAt })
    .from(services)
    .where(inArray(services.id, ids));

  const weightedAt = new Map(activity.map((a) => [`${a.serviceId}:${a.windowStart.getTime()}`, a.weighted]));
  const processed = runs.map((r) => ({ at: r.windowStart, weekday: getCaracasWeekdayHour(r.windowStart).weekday }));

  return new Map(serviceRows.map((service) => {
    const own = periods.filter((p) => p.serviceId === service.id);
    const samples: ReferenceSample[] = [];
    for (const run of processed) {
      const value = weightedAt.get(`${service.id}:${run.at.getTime()}`);
      // Antes del alta no había dónde reportar: ese cero no es un cero observado.
      if (value === undefined && run.at < service.createdAt) continue;
      if (duringIncident(run.at, own, windowMinutes)) continue;
      samples.push({ weekday: run.weekday, value: value ?? 0 });
    }
    return [service.id, chooseReference(samples, weekday)];
  }));
}
