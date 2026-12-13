import type { Metadata } from 'next';
import Link from 'next/link';
import { getDirectoryServices, getCategories, getCategoriesWithActiveServices, type DirectorySort } from '@/lib/queries/directory';
import { categoryHref } from '@/lib/nav';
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

const STATUS_OPTIONS: { value: OperationalStatus; label: string }[] = [
  { value: 'normal', label: 'Normal' },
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

export default async function ServicesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const validStatus = STATUS_OPTIONS.find((o) => o.value === params.status)?.value;
  const validSort = SORT_OPTIONS.find((o) => o.value === params.sort)?.value;

  const [{ services, total }, categoryList, browsableCategories] = await Promise.all([
    getDirectoryServices({ q: params.q, category: params.category, status: validStatus, sort: validSort }),
    getCategories(),
    getCategoriesWithActiveServices(),
  ]);

  const freshness = await getEngineFreshness();

  // Solo lo que pinta cada tarjeta: la descripción completa viaja 579 veces en el HTML y en la carga de React.
  const slimServices = services.map((service) => ({
    ...service,
    description: service.description && service.description.length > 150
      ? service.description.slice(0, 147).trimEnd() + '…'
      : service.description,
  }));
  const activeFilters = [params.q, params.category, validStatus].filter(Boolean).length;

  return (
    <div className="container-page py-8 sm:py-10">
      <EngineFreshnessNotice freshness={freshness} className="mb-6" />
      {(!validSort || validSort === 'activity') && <HomeAutoRefresh />}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <p className="eyebrow">Directorio</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Servicios</h1>
        </div>
        <p className="font-mono text-sm text-ink-muted tabular-nums">{total} servicios</p>
      </div>
      {(!validSort || validSort === 'activity') && (
        <p className="section-lead">
          Los aumentos repentinos de reportes aparecen primero. El orden se actualiza cada minuto;
          esto no significa que exista una falla confirmada.
        </p>
      )}

      <form className="panel mt-6 p-3" action="/servicios" role="search">
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="q">
            Buscar
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={params.q}
            placeholder="Buscar un servicio…"
            className="field h-11 flex-1"
          />
          <button type="submit" className="btn-primary h-11 shrink-0">
            Filtrar
          </button>
        </div>
        <details className="dir-filters group mt-2" open={activeFilters > 0 ? true : undefined}>
          <summary className="cursor-pointer list-none px-1 py-1 text-sm font-medium text-link marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Más filtros: categoría, estado y orden</span>
            <span className="hidden group-open:inline">Ocultar filtros</span>
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="sr-only" htmlFor="category">
              Categoría
            </label>
            <select id="category" name="category" defaultValue={params.category ?? ''} className="field h-11">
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
            <select id="status" name="status" defaultValue={validStatus ?? ''} className="field h-11">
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
            <select id="sort" name="sort" defaultValue={validSort ?? 'activity'} className="field h-11">
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </details>
      </form>

      {/* Enlaces HTML rastreables a cada categoría (el filtro ?category= no se indexa). */}
      <nav aria-labelledby="explorar-categorias" className="mt-6">
        <h2 id="explorar-categorias" className="eyebrow text-ink-muted">
          Explorar por categoría
        </h2>
        <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {browsableCategories.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link
                href={categoryHref(c.slug)}
                className="chip"
              >
                {c.name} <span className="font-mono tabular-nums text-ink-muted">{c.total}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8">
        <ViewToggleProvider>
          <ServiceGrid services={slimServices} pageSize={60} />
        </ViewToggleProvider>
      </div>
    </div>
  );
}
