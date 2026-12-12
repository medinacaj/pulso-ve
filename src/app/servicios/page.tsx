import type { Metadata } from 'next';
import Link from 'next/link';
import { getDirectoryServices, getCategories, getCategoriesWithActiveServices, type DirectorySort } from '@/lib/queries/directory';
import { ROUTE, categoryHref } from '@/lib/nav';
import { ViewToggleProvider } from '@/components/directory/ViewToggle';
import { ServiceGrid } from '@/components/directory/ServiceGrid';
import { HomeAutoRefresh } from '@/components/home/HomeAutoRefresh';
import type { OperationalStatus } from '@/lib/engine/status-bands';
import { EngineFreshnessNotice } from '@/components/ui/EngineFreshnessNotice';
import { getEngineFreshness } from '@/lib/queries/engine';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Servicios',
  alternates: { canonical: '/servicios' },
  description: 'Directorio de servicios en Venezuela y plataformas internacionales: correo, nube, inteligencia artificial, videojuegos, comercio, telecomunicaciones y banca.',
};

// Un incidente resuelto no demuestra disponibilidad actual.
const STATUS_OPTIONS: { value: Exclude<OperationalStatus, 'normal'>; label: string }[] = [
  { value: 'possible_outage', label: 'Posible interrupción' },
  { value: 'outage_detected', label: 'Interrupción detectada' },
  { value: 'outage_high_confidence', label: 'Interrupción de alta confianza' },
  { value: 'insufficient_data', label: 'Sin datos suficientes' },
];

const SORT_OPTIONS: { value: DirectorySort; label: string }[] = [
  { value: 'alphabetical', label: 'Alfabético' },
  { value: 'activity', label: 'Actividad reciente' },
  { value: 'stability', label: 'Por estabilidad' },
];

type DirectorySearchValue = string | string[] | undefined;

function firstSearchValue(value: DirectorySearchValue): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

export default async function ServicesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<'q' | 'category' | 'status' | 'sort', DirectorySearchValue>>>;
}) {
  const params = await searchParams;
  const q = firstSearchValue(params.q);
  const category = firstSearchValue(params.category);
  const status = firstSearchValue(params.status);
  const sort = firstSearchValue(params.sort);
  const validStatus = STATUS_OPTIONS.find((o) => o.value === status)?.value;
  const validSort = SORT_OPTIONS.find((o) => o.value === sort)?.value;
  const hasFilters = Boolean(q || category || validStatus);

  const [{ services, total }, categoryList, browsableCategories] = await Promise.all([
    getDirectoryServices({ q, category, status: validStatus, sort: validSort }),
    getCategories(),
    getCategoriesWithActiveServices(),
  ]);

  const freshness = await getEngineFreshness();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <EngineFreshnessNotice freshness={freshness} />
      {(!validSort || validSort === 'activity') && <HomeAutoRefresh />}
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Servicios</h1>
        <p className="font-mono text-sm text-ink-muted tabular-nums">{total} servicios</p>
      </div>
      {(!validSort || validSort === 'activity') && (
        <p className="mt-2 text-sm text-ink-muted">
          Los aumentos repentinos de reportes aparecen primero. El orden se actualiza cada minuto;
          esto no significa que exista una falla confirmada.
        </p>
      )}

      <form
        key={JSON.stringify([q, category, validStatus, validSort])}
        className="mt-6 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]"
        action={ROUTE.services.href}
      >
        <label className="sr-only" htmlFor="q">
          Buscar
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Buscar un servicio…"
          className="w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-pulse-500"
        />

        <label className="sr-only" htmlFor="category">
          Categoría
        </label>
        <select
          id="category"
          name="category"
          defaultValue={category}
          className="w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-pulse-500"
        >
          <option value="">Toda categoría</option>
          {categoryList.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="status">
          Estado
        </label>
        <select
          id="status"
          name="status"
          aria-describedby="estado-directorio-ayuda"
          defaultValue={validStatus ?? ''}
          className="w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-pulse-500"
        >
          <option value="">Todo estado</option>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="sort">
          Ordenar
        </label>
        <select
          id="sort"
          name="sort"
          defaultValue={validSort ?? 'activity'}
          className="w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-pulse-500"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <button type="submit" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          Filtrar
        </button>
      </form>
      <p id="estado-directorio-ayuda" className="mt-2 text-sm text-ink-muted">
        «Sin datos suficientes» no confirma que un servicio esté disponible.
      </p>

      {/* Enlaces HTML rastreables a cada categoría (el filtro ?category= no se indexa). */}
      <nav aria-labelledby="explorar-categorias" className="mt-6">
        <h2 id="explorar-categorias" className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Explorar por categoría
        </h2>
        <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 text-sm sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {browsableCategories.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link
                href={categoryHref(c.slug)}
                className="inline-block whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 text-ink-muted hover:border-pulse-500 hover:text-ink"
              >
                {c.name} <span className="font-mono text-xs tabular-nums">({c.total})</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8">
        {total === 0 && hasFilters ? (
          <div className="rounded-xl border border-border px-5 py-8 text-center">
            <p className="text-sm text-ink-muted" role="status">
              Ningún servicio coincide con estos filtros.
            </p>
            <Link
              href={ROUTE.services.href}
              className="mt-3 inline-flex min-h-11 items-center rounded-md border border-border px-4 font-semibold text-ink underline underline-offset-4 hover:bg-surface"
            >
              Quitar filtros
            </Link>
          </div>
        ) : (
          <ViewToggleProvider>
            <ServiceGrid services={services} />
          </ViewToggleProvider>
        )}
      </div>
    </div>
  );
}
