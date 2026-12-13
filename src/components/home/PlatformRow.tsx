import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ServiceSummary } from '@/lib/queries/home';
import { BrandMark } from './BrandMark';

/**
 * Fila compacta para las plataformas internacionales de la portada: logotipo,
 * nombre, reportes de 24 h y estado. Toda la fila abre la ficha mediante un
 * único enlace nativo (sin controles anidados).
 */
export function PlatformRow({ service }: { service: ServiceSummary }) {
  return (
    <li className="platform-row relative flex min-w-0 items-center gap-3 rounded-xl px-2 py-2">
      <div className="h-10 w-12 shrink-0 rounded-lg bg-white p-1 shadow-[0_0_0_1px_rgb(var(--border))]">
        <BrandMark slug={service.slug} name={service.name} categorySlug={service.categorySlug} />
      </div>
      <div className="min-w-0 flex-1">
        <Link
          href={`/servicios/${encodeURIComponent(service.slug)}`}
          aria-label={`Ver estado y reportes de ${service.name}`}
          className="platform-row-link block truncate text-sm font-semibold text-ink"
        >
          {service.name}
        </Link>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          <StatusBadge status={service.status} size="sm" />
        </div>
      </div>
      <span className="shrink-0 font-mono text-xs tabular-nums text-ink-muted" title="Reportes en las últimas 24 horas">
        {service.reportsLast24h}
        <span className="sr-only"> reportes en 24 horas</span>
      </span>
    </li>
  );
}
