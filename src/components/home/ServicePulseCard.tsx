import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { sparklinePolyline } from '@/lib/queries/home-trends';
import type { ServiceSummary } from '@/lib/queries/home';
import { FavoriteButton } from './FavoriteButton';
import { BrandMark } from './BrandMark';

/**
 * Fila del tablero de servicios destacados: puesto, logotipo, nombre, curva real
 * de 24 h, cifra y estado. Toda la fila abre la ficha mediante un enlace nativo
 * extendido; reporte rápido y favorito siguen siendo controles independientes,
 * nunca anidados dentro del enlace. El color de categoría identifica el tema,
 * no la gravedad.
 */
export function ServicePulseCard({
  service,
  rank,
}: {
  service: ServiceSummary & { hourlyReports: number[] };
  rank: number;
}) {
  const line = sparklinePolyline(service.hourlyReports);
  const reports = service.hourlyReports.reduce((sum, count) => sum + count, 0);
  return (
    <li className="relative min-w-0 border-b border-border lg:[&:nth-child(6)]:border-b-0 last:border-b-0">
      <article
        data-category={service.categorySlug}
        data-rapid-surge={service.surgeScore > 0 ? 'true' : 'false'}
        className="service-tile flex min-w-0 items-center"
      >
        <Link
          href={`/servicios/${encodeURIComponent(service.slug)}`}
          aria-label={`Ver estado y reportes de ${service.name}`}
          className="service-tile-link grid min-w-0 flex-1 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 pl-3 pr-1 sm:grid-cols-[auto_auto_minmax(0,1fr)_minmax(0,11rem)] sm:pl-4"
        >
          <span aria-hidden="true" className="service-rank flex h-7 w-8 items-center justify-center rounded text-xs font-semibold text-ink-muted">
            {String(rank).padStart(2, '0')}
          </span>
          <div data-card-logo className="h-10 w-12 shrink-0 rounded bg-white p-0.5 shadow-[0_0_0_1px_rgb(var(--border))]">
            <BrandMark slug={service.slug} name={service.name} categorySlug={service.categorySlug} />
          </div>
          <div data-card-title className="min-w-0 pr-[5.5rem] sm:pr-0">
            <h3 className="truncate font-display text-[15px] font-bold leading-tight tracking-tight text-ink sm:text-base">
              {service.name}
            </h3>
            <p className="mt-0.5 truncate text-xs font-semibold" title={service.categoryName}>
              {service.categoryName}
            </p>
          </div>

          <div className="col-span-3 min-w-0 pl-[5.75rem] sm:col-span-1 sm:pl-0">
            <div className="flex min-w-0 items-end gap-2">
              <div data-card-trend className="h-6 min-w-0 flex-1">
                {line ? (
                  <svg viewBox="0 0 300 64" preserveAspectRatio="none"
                    className="service-tile-chart block h-full w-full"
                    role="img" aria-label={`Distribución horaria de ${reports} reportes reales de ${service.name} durante las últimas 24 horas`}>
                    <line x1="0" x2="300" y1="62" y2="62" stroke="currentColor" opacity=".2" />
                    <polyline fill="none" stroke="currentColor" strokeWidth="2.5"
                      strokeLinejoin="round" points={line} vectorEffect="non-scaling-stroke" />
                  </svg>
                ) : (
                  <div className="flex h-full w-full items-end border-b border-dashed border-border pb-0.5" aria-label="Sin reportes para representar en las últimas 24 horas">
                    <span className="truncate text-[11px] text-ink-muted">Sin reportes recientes</span>
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[11px] text-ink-muted" title="Reportes en las últimas 24 horas">
                <span className="font-mono font-semibold tabular-nums text-ink">{reports}</span>
                <span aria-hidden="true"> · 24 h</span>
                <span className="sr-only"> reportes en 24 horas</span>
              </span>
            </div>
            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2">
              <StatusBadge status={service.status} size="sm" />
              {service.surgeScore > 0 && (
                <span className="bg-signal px-1 text-[11px] font-semibold text-[#141414]" title="Aumento de reportes distintos en los últimos 30 minutos; no confirma una falla">
                  ↗ Reportes en aumento · 30 min
                </span>
              )}
            </div>
          </div>
        </Link>

        <div data-card-actions className="service-tile-actions absolute right-2 top-2.5 z-20 flex shrink-0 items-center gap-1 sm:static sm:pr-3">
          <Link
            href={`/servicios/${encodeURIComponent(service.slug)}#reportar`}
            aria-label={`Reportar falla de ${service.name}`}
            title={`Reportar falla de ${service.name}`}
            className="quick-report bg-red-600"
          >
            <span aria-hidden="true" className="text-lg font-black leading-none">!</span>
          </Link>
          <FavoriteButton slug={service.slug} name={service.name} inline />
        </div>
      </article>
    </li>
  );
}
