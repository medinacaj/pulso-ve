import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../src/lib/db/client';
import {
  aggregatedWindows, categories, engineRuns, incidentRegions, incidents, issueTypes, reports, services, states,
} from '../src/lib/db/schema';
import { runEngineCycle } from '../src/lib/engine/cycle';

/**
 * El ciclo completo contra PostgreSQL real. Usa un servicio ficticio y ventanas del
 * año 2021 (nunca coinciden con datos del motor) y lo borra todo al terminar.
 */
const SLUG = 'prueba-ciclo-motor-vitest';
const MIN = 60_000;
const SPIKE = new Date('2021-03-10T14:00:00Z'); // miércoles, 10:00 en Caracas
const at = (n: number) => new Date(SPIKE.getTime() + n * 15 * MIN);

let serviceId: string;
let issueTypeId: string;
let stateIds: string[];

async function addReports(windowStart: Date, count: number, options: { suspicious?: boolean; sameDevice?: boolean } = {}) {
  await db.insert(reports).values(Array.from({ length: count }, (_, i) => ({
    serviceId,
    issueTypeId,
    stateId: stateIds[i % 2],
    anonymousHash: options.sameDevice ? 'mismo' : `h${windowStart.getTime()}-${i}`,
    ipPrefixHash: 'prueba',
    suspicious: options.suspicious ?? false,
    createdAt: new Date(windowStart.getTime() + (i + 1) * 1000),
  })));
}

const run = (n: number) => runEngineCycle(at(n), 15);
const myIncidents = () => db.select().from(incidents).where(eq(incidents.serviceId, serviceId));

async function clean() {
  await db.delete(services).where(eq(services.slug, SLUG)); // en cascada: reportes, ventanas, incidentes
  await db.delete(engineRuns).where(sql`${engineRuns.windowStart} < '2022-01-01'`);
}

beforeAll(async () => {
  await clean();
  const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
  const [issue] = await db.select({ id: issueTypes.id }).from(issueTypes).limit(1);
  stateIds = (await db.select({ id: states.id }).from(states).limit(2)).map((s) => s.id);
  issueTypeId = issue.id;
  const [service] = await db.insert(services).values({
    slug: SLUG, name: 'Prueba del ciclo del motor', categoryId: category.id, createdAt: new Date('2020-01-01T00:00:00Z'),
  }).returning({ id: services.id });
  serviceId = service.id;
  // Seis días con el motor en marcha a esa hora y sin un solo reporte.
  await db.insert(engineRuns).values(
    Array.from({ length: 6 * 4 }, (_, i) => ({
      windowStart: new Date(SPIKE.getTime() - (Math.floor(i / 4) + 1) * 24 * 60 * MIN + (i % 4) * 15 * MIN),
      windowMinutes: 15,
    })),
  );
});

afterAll(clean);

describe('ciclo del motor (PostgreSQL)', () => {
  it('una ventana sin reportes queda registrada sin crear filas vacías', async () => {
    const result = await run(-1);
    expect(result.outcome).toBe('processed');
    expect(await db.select().from(aggregatedWindows).where(eq(aggregatedWindows.serviceId, serviceId))).toHaveLength(0);
    expect(await db.select().from(engineRuns).where(eq(engineRuns.windowStart, at(-1)))).toHaveLength(1);
  });

  it('no repite una ventana ya cerrada en modo cron', async () => {
    expect((await runEngineCycle(at(-1), 15, { skipIfProcessed: true })).outcome).toBe('already_processed');
  });

  it('un pico sostenido abre un incidente a la segunda ventana, no a la primera', async () => {
    await addReports(at(0), 12);
    await run(0);
    expect(await myIncidents()).toHaveLength(0);

    await addReports(at(1), 12);
    await run(1);
    const [incident, ...rest] = await myIncidents();
    expect(rest).toHaveLength(0);
    expect(incident.status).not.toBe('resolved');
    expect(incident.confidence).toBeGreaterThanOrEqual(55);
    expect(await db.select().from(incidentRegions).where(eq(incidentRegions.incidentId, incident.id))).toHaveLength(2);
  });

  it('repetir la misma ventana no duplica filas ni incidentes', async () => {
    await run(1);
    const rows = await db.select().from(aggregatedWindows).where(and(
      eq(aggregatedWindows.serviceId, serviceId), eq(aggregatedWindows.windowStart, at(1)), isNull(aggregatedWindows.stateId),
    ));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ totalReports: 12, uniqueReporters: 12 });
    expect(await myIncidents()).toHaveLength(1);
  });

  it('sin reportes, el incidente pasa a recuperación y se cierra a la segunda ventana', async () => {
    await run(2);
    expect((await myIncidents())[0].status).toBe('recovering');
    await run(3);
    const [incident] = await myIncidents();
    expect(incident.status).toBe('resolved');
    expect(incident.endedAt).toEqual(at(3));
  });

  it('una avalancha de reportes sospechosos no abre un incidente', async () => {
    const next = [24 * 4, 24 * 4 + 1]; // el día siguiente a la misma hora
    for (const n of next) {
      await addReports(at(n), 2);
      await addReports(at(n), 12, { suspicious: true, sameDevice: true });
      await run(n);
    }
    expect((await myIncidents()).filter((i) => i.status !== 'resolved')).toHaveLength(0);
    const rows = await db.select().from(aggregatedWindows).where(and(
      eq(aggregatedWindows.serviceId, serviceId),
      inArray(aggregatedWindows.windowStart, next.map(at)),
      isNull(aggregatedWindows.stateId),
    ));
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.uniqueReporters).toBe(2);
      expect(row.weightedReports).toBeCloseTo(4.4, 3);
    }
  });

  it('no se solapa con otra ejecución en marcha', async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(7285301)`);
      expect((await run(200)).outcome).toBe('busy');
    });
    expect(await db.select().from(engineRuns).where(eq(engineRuns.windowStart, at(200)))).toHaveLength(0);
  });
});
