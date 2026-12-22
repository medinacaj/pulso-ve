import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { sparklinePolyline } from '@/lib/queries/home-trends';
import type { ServiceSummary } from '@/lib/queries/home';
import { FavoriteButton } from './FavoriteButton';
import { BrandMark } from './BrandMark';

/**
 * The entire tile opens its service detail via a stretched accessible link.
 * Report and favorite actions remain independent controls above that link;
 * neither is nested inside another interactive element.
 * Category colors identify topics, not operational severity or uptime.
 */
export function ServicePulseCard({
  service,
}: {
  service: ServiceSummary & { hourlyReports: number[] };
}) {
  const line = sparklinePolyline(service.hourlyReports);
  const reports = service.hourlyReports.reduce((sum, count) => sum + count, 0);
  return (
    <li className="relative min-w-0">
      <article
        data-category={service.categorySlug}
        data-rapid-surge={service.surgeScore > 0 ? 'true' : 'false'}
        className="service-tile relative flex h-full min-h-[248px] min-w-0 flex-col overflow-hidden"
      >
        <Link
          href={`/servicios/${encodeURIComponent(service.slug)}`}
          aria-label={`Ver estado y reportes de ${service.name}`}
          className="service-tile-link flex min-w-0 flex-1 flex-col px-3 pb-1 pt-3.5 sm:px-4"
        >
          <div data-card-title className="min-h-[46px] min-w-0">
            <h3 className="line-clamp-2 font-display text-[15px] font-semibold leading-snug tracking-tight text-ink sm:text-base">
              {service.name}
            </h3>
            <p className="mt-0.5 truncate text-[11px] font-semibold sm:text-xs" title={service.categoryName}>
              {service.categoryName}
            </p>
          </div>

          <div data-card-logo className="mt-2 flex h-[72px] shrink-0 items-center justify-center sm:h-[80px]">
            <BrandMark slug={service.slug} name={service.name} categorySlug={service.categorySlug} />
          </div>

          <div className="mt-3 min-w-0">
            <div className="flex min-w-0 items-center justify-between gap-1 text-[11px] text-ink-muted sm:text-xs">
              <span className="truncate">Reportes · 24 h</span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-ink">{reports}</span>
            </div>
            <div data-card-trend className="mt-1.5 h-[60px] w-full min-w-0">
              {line ? (
                <svg viewBox="0 0 300 64" preserveAspectRatio="none"
                  className="service-tile-chart block h-full w-full"
                  role="img" aria-label={`Distribución horaria de ${reports} reportes reales de ${service.name} durante las últimas 24 horas`}>
                  <line x1="5" x2="295" y1="59" y2="59" stroke="currentColor" opacity=".15" />
                  <polyline fill="none" stroke="currentColor" strokeWidth="3"
                    strokeLinecap="round" strokeLinejoin="round" points={line} vectorEffect="non-scaling-stroke" />
                </svg>
              ) : (
                <div className="flex h-full w-full items-end" aria-label="Sin reportes para representar en las últimas 24 horas">
                  <div className="flex w-full items-center gap-2 border-b border-border pb-2">
                    <span className="text-[11px] text-ink-muted sm:text-xs">Sin reportes recientes</span>
                  </div>
                </div>
              )}
            </div>
            {service.surgeScore > 0 && (
              <p className="mt-1 text-[11px] font-medium text-link" title="Aumento de reportes distintos en los últimos 30 minutos; no confirma una falla">
                ↗ Reportes en aumento · 30 min
              </p>
            )}
            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1">
              <StatusBadge status={service.status} size="sm" />
            </div>
          </div>
        </Link>

        <div data-card-actions className="service-tile-actions relative z-20 flex h-10 shrink-0 items-center justify-end gap-2 px-3 sm:px-4">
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
