import { eq, sql } from 'drizzle-orm';
import type { DbExecutor } from '@/lib/db/client';
import { aggregatedWindows } from '@/lib/db/schema';

/**
 * Agrega UNA ventana [windowStart, windowEnd) de todos los servicios activos con
 * una sola sentencia: una fila por servicio (state_id null) y otra por cada estado
 * con reportes. Los servicios sin reportes no generan fila: que la ventana se
 * procesó consta en `engine_runs`.
 *
 * - `weighted_reports`: un reporte marcado sospechoso pesa 0,2 en vez de 1. Se
 *   conserva para auditoría, pero apenas mueve la señal.
 * - `unique_reporters`: solo cuenta identidades con algún reporte no sospechoso.
 *
 * Idempotente: borra y vuelve a insertar la ventana completa. Debe ejecutarse
 * dentro de la transacción del ciclo (cycle.ts).
 */
export async function aggregateWindow(
  tx: DbExecutor,
  windowStart: Date,
  windowMinutes: number,
): Promise<{ servicesWithReports: number }> {
  const start = windowStart.toISOString();
  const end = new Date(windowStart.getTime() + windowMinutes * 60_000).toISOString();

  await tx.delete(aggregatedWindows).where(eq(aggregatedWindows.windowStart, windowStart));

  const inserted = await tx.execute<{ state_id: string | null }>(sql`
    insert into aggregated_windows
      (service_id, state_id, window_start, window_end, total_reports, unique_reporters, weighted_reports)
    select r.service_id, r.state_id, ${start}::timestamptz, ${end}::timestamptz,
      count(*)::int,
      (count(distinct r.anonymous_hash) filter (where not r.suspicious))::int,
      sum(case when r.suspicious then 0.2 else 1 end)::real
    from reports r
    join services s on s.id = r.service_id and s.active
    where r.created_at >= ${start}::timestamptz and r.created_at < ${end}::timestamptz
    group by grouping sets ((r.service_id), (r.service_id, r.state_id))
    returning state_id
  `);

  return { servicesWithReports: [...inserted].filter((row) => row.state_id === null).length };
}
