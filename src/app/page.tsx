import Link from 'next/link';
import { getHomeData } from '@/lib/queries/home';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ServicePulseCard } from '@/components/home/ServicePulseCard';
import { HomeAutoRefresh } from '@/components/home/HomeAutoRefresh';
import { OfficialMicrosoftStatus } from '@/components/home/OfficialMicrosoftStatus';
import { PlatformRow } from '@/components/home/PlatformRow';
import { ROUTE, isRouteAvailable, categoryHref } from '@/lib/nav';
import { EngineFreshnessNotice } from '@/components/ui/EngineFreshnessNotice';
import { getEngineFreshness } from '@/lib/queries/engine';
import { JsonLd } from '@/components/ui/JsonLd';
import { websiteJsonLd } from '@/lib/seo';
import { getCategoriesWithActiveServices } from '@/lib/queries/directory';

// Citizen activity is time-sensitive and must not be served from a stale static page.
export const dynamic = 'force-dynamic';


const HERO_CATEGORIES = [
  { slug: 'telecomunicaciones', label: 'Internet y telefonía' },
  { slug: 'banca-y-pagos', label: 'Bancos y pagos' },
  { slug: 'servicios-publicos', label: 'Luz, agua y gas' },
  { slug: 'streaming', label: 'Streaming' },
];

const CARACAS_NOW = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit',
});

const METHODOLOGY_STEPS = [
  { title: 'Recopilación', text: 'Reportes ciudadanos anónimos y señales técnicas disponibles, cuando existan.' },
  { title: 'Comparación', text: 'Cada ventana se compara contra el comportamiento habitual de ese servicio, no contra un umbral fijo.' },
  { title: 'Validación', text: 'Diversidad de reportantes, persistencia y señales técnicas antes de confiar en una desviación.' },
  { title: 'Publicación del estado', text: 'Un estado prudente, nunca una afirmación categórica sin evidencia suficiente.' },
];

export default async function HomePage() {
  const [data, freshness, categories] = await Promise.all([
    getHomeData(), getEngineFreshness(), getCategoriesWithActiveServices(),
  ]);
  const featured = data.featuredServices;
  const half = Math.ceil(featured.length / 2);

  return (
    <>
      <HomeAutoRefresh />
      <JsonLd data={websiteJsonLd()} />

      {/* Franja de datos: hora de Caracas y estado del motor, como el sumario de un boletín. */}
      <div className="pulse-strip">
        <div className="container-page flex h-9 items-center gap-x-5 overflow-x-auto whitespace-nowrap font-mono text-[11px] font-medium uppercase tracking-wide">
          <span>Caracas · {CARACAS_NOW.format(new Date())}</span>
          <span className="hidden sm:inline">{data.totals.servicesCount} servicios en el catálogo</span>
          <span className="hidden md:inline">{data.totals.reportsLast24h} reportes en 24 h</span>
        </div>
      </div>

      {/* Portada centrada en la búsqueda; la guía de uso vive en el pie (#ayuda). */}
      <section className="home-hero">
        <div className="container-page grid gap-10 pb-12 pt-10 sm:pb-16 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-end">
          <div className="min-w-0">
            <p className="eyebrow">Monitoreo ciudadano · Venezuela</p>
            <h1 className="mt-4 max-w-3xl font-display text-[40px] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-6xl lg:text-7xl">
              ¿Tu internet, banco o aplicación está <mark>fallando</mark>?
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-7 text-ink-muted">
              Busca servicios, consulta reportes de otras personas y comparte un problema.
            </p>
            <form action="/servicios" className="home-search mt-7 flex max-w-xl items-stretch rounded-md p-1.5 transition-shadow" role="search">
              <label htmlFor="hero-search" className="sr-only">Buscar un servicio</label>
              <input
                id="hero-search"
                name="q"
                type="search"
                placeholder="Ej. CANTV, Banesco, WhatsApp…"
                className="min-w-0 flex-1 px-3 text-base text-ink placeholder:text-ink-muted"
              />
              <button type="submit" className="btn-signal h-11 shrink-0 px-5 text-base">
                Buscar
              </button>
            </form>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Categorías frecuentes">
              {HERO_CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={categoryHref(c.slug)} className="chip">
                    {c.label} <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="home-pulse-box rounded-md p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#c9c4ba]">Pulso de las últimas 24 h</p>
            <dl className="mt-4 grid grid-cols-2 gap-4" aria-label="Actividad reciente de reportes">
              <div>
                <dt className="text-xs">Reportes (24h)</dt>
                <dd className="mt-1 font-mono text-4xl font-semibold tabular-nums">{data.totals.reportsLast24h}</dd>
              </div>
              <div>
                <dt className="text-xs">Incidentes activos</dt>
                <dd className="mt-1 font-mono text-4xl font-semibold tabular-nums">{data.totals.incidentsOpen}</dd>
              </div>
            </dl>
            <p className="mt-4 border-t border-[#3a3935] pt-3 text-xs leading-5 text-[#c9c4ba]">
              Cero reportes no confirma que todo funcione.
            </p>
          </div>
        </div>
      </section>

      {freshness.state !== 'fresh' && (
        <div className="container-page pt-6">
          <EngineFreshnessNotice freshness={freshness} className="" />
        </div>
      )}

      {/* Incidentes activos */}
      {data.activeIncidents.length > 0 && (
        <section className="container-page pt-10" aria-labelledby="home-incidents-title">
          <div className="rule-top pt-4">
            <h2 id="home-incidents-title" className="font-display text-xl font-extrabold">Incidentes activos</h2>
            <ul className="mt-3 divide-y divide-border">
              {data.activeIncidents.map((inc) => (
                <li key={inc.id} className="flex items-center justify-between gap-4 py-3">
                  <Link href={`/servicios/${inc.serviceSlug}`} className="font-semibold hover:underline">
                    {inc.serviceName}
                  </Link>
                  <StatusBadge status={inc.status === 'confirmed' ? 'outage_high_confidence' : inc.status === 'high_confidence' ? 'outage_high_confidence' : inc.status === 'detected' ? 'outage_detected' : inc.status === 'recovering' ? 'recovering' : 'possible_outage'} size="sm" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Tablero de servicios destacados: filas numeradas con tendencias reales de reportes. */}
      <section className="home-featured-band container-page pt-14" aria-labelledby="home-services-title">
        <div className="rule-top flex flex-col gap-x-6 gap-y-4 pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">El tablero</p>
            <h2 id="home-services-title" className="section-title mt-2">
              {data.hasRapidSurge
                ? 'Servicios con reportes en aumento'
                : data.hasAnyActivity ? 'Servicios con más reportes recientes' : 'Servicios de interés en Venezuela'}
            </h2>
            <p className="section-lead">
              Los servicios con aumentos repentinos de reportes suben al inicio. El orden se actualiza cada minuto;
              un aumento no confirma por sí solo una interrupción.
            </p>
          </div>
          <Link href="/servicios" className="btn-ghost self-start shrink-0 sm:self-auto">
            Ver los {data.totals.servicesCount} servicios <span aria-hidden="true">→</span>
          </Link>
        </div>

        <ul className="mt-6 grid overflow-hidden rounded-md border border-border bg-surface lg:grid-flow-col lg:grid-cols-2 lg:[&>li:nth-child(n+7)]:border-l"
          style={{ gridTemplateRows: `repeat(${half}, auto)` }}>
          {featured.map((service, i) => (
            <ServicePulseCard key={service.slug} service={service} rank={i + 1} />
          ))}
        </ul>
        <p className="mt-3 fine-print" aria-label="Cobertura de monitoreo verificable">
          Servicios con mediciones técnicas registradas en 24 h: <strong className="font-mono text-ink">{data.totals.servicesWithRecentTechnicalChecks}</strong>{' '}
          (solo no demostrativos; la medición no confirma disponibilidad). Las estrellas guardan favoritos solo en este dispositivo.
        </p>
      </section>

      {/* Índice de categorías: enlaces HTML rastreables a cada página de categoría. */}
      <section className="container-page pt-16" aria-labelledby="home-categories-title">
        <div className="rule-top pt-5">
          <p className="eyebrow">Índice</p>
          <h2 id="home-categories-title" className="section-title mt-2">Explora por categoría</h2>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={categoryHref(c.slug)} className="cat-tile flex h-full min-h-[96px] flex-col justify-between bg-surface p-3.5">
                <span className="font-mono text-2xl font-semibold tabular-nums">{c.total}</span>
                <span className="cat-sub text-sm font-semibold leading-tight">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Plataformas internacionales: grupos curados en filas compactas; datos reales, sin garantía de disponibilidad. */}
      <section className="home-platform-band container-page pt-16" aria-labelledby="global-platforms-title">
        <div className="rule-top pt-5">
          <p className="eyebrow">Plataformas internacionales</p>
          <h2 id="global-platforms-title" className="section-title mt-2">
            Correo, nube, juegos y servicios del mundo
          </h2>
          <p className="section-lead">
            Cloudflare, Gmail, Outlook, Fortnite y otras plataformas globales. Estar en el catálogo no significa que
            tengamos mediciones en todos los países; sin reportes suficientes verás «Sin datos suficientes».
          </p>
        </div>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Ir a una categoría de plataformas globales">
          {data.globalServiceSections.map((section) => (
            <a key={section.id} href={`#global-${section.id}`} className="chip shrink-0">
              {section.title}
            </a>
          ))}
        </nav>
        <div className="mt-6 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {data.globalServiceSections.map((section) => (
            <div key={section.id} id={`global-${section.id}`} className="min-w-0 scroll-mt-24 border-t-2 border-ink pt-3">
              <h3 className="font-display text-base font-bold leading-tight">{section.title}</h3>
              <p className="mt-0.5 text-xs text-ink-muted">{section.description}</p>
              <ul className="mt-3 divide-y divide-border">
                {section.services.map((service) => (
                  <PlatformRow key={service.slug} service={service} />
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 fine-print">
          Las cifras solo representan reportes efectivamente registrados. Los logotipos identifican a sus titulares y no
          implican afiliación, patrocinio ni validación de disponibilidad; los servicios sin archivo verificado muestran un
          identificador tipográfico.{' '}
          <Link href="/creditos-marcas" className="text-link-u">Fuentes y créditos de logotipos</Link>.
        </p>
      </section>

      <OfficialMicrosoftStatus />

      {/* Cómo funciona: metodología resumida y estado honesto de los datos */}
      <section className="container-page pt-16" aria-labelledby="home-method-title">
        <div className="rule-top grid gap-8 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <p className="eyebrow">Metodología</p>
            <h2 id="home-method-title" className="section-title mt-2">Cómo determinamos el estado de un servicio</h2>
            <h3 className="mt-6 text-sm font-bold">Problemas más reportados</h3>
            {data.totals.reportsLast24h > 0 ? (
              <p className="mt-1 text-sm text-ink-muted">
                {data.totals.reportsLast24h} reportes en las últimas 24 horas.
              </p>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">
                Todavía no hay suficientes reportes en las últimas 24 horas para mostrar una tendencia.
              </p>
            )}
            {isRouteAvailable(ROUTE.methodology) && (
              <Link href={ROUTE.methodology.href} className="mt-5 inline-block text-sm font-semibold text-link-u">
                Leer la metodología completa →
              </Link>
            )}
          </div>
          <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {METHODOLOGY_STEPS.map((step, i) => (
              <li key={step.title} className="border-t border-border pt-3">
                <span className="font-mono text-3xl font-semibold text-ink">{String(i + 1).padStart(2, '0')}</span>
                <p className="mt-1 font-display text-lg font-bold">{step.title}</p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
