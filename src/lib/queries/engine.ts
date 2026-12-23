import { max } from 'drizzle-orm';
import { cache } from 'react';
import { db } from '@/lib/db/client';
import { engineRuns } from '@/lib/db/schema';
import { engineFreshness, type EngineFreshness } from '@/lib/engine/freshness';

/** Cuándo terminó el último ciclo del motor (no la ventana que procesó). */
export async function getLastEngineRunAt(): Promise<Date | null> {
  const [row] = await db.select({ last: max(engineRuns.finishedAt) }).from(engineRuns);
  return row?.last ?? null;
}

/** Frescura del motor, cacheada por petición (la usan aviso y página en el mismo render). */
export const getEngineFreshness = cache(async (): Promise<EngineFreshness> => engineFreshness(await getLastEngineRunAt()));
