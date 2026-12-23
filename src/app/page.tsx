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

// Citizen activity is time-sensitive and must not be served from a stale static page.
export const dynamic = 'force-dynamic';


const HERO_CATEGORIES = [
  { slug: 'telecomunicaciones', label: 'Internet y telefonía' },
  { slug: 'banca-y-pagos', label: 'Bancos y pagos' },
  { slug: 'servicios-publicos', label: 'Luz, agua y gas' },
  { slug: 'streaming', label: 'Streaming' },
];

const METHODOLOGY_STEPS = [
  { title: 'Recopilación', text: 'Reportes ciudadanos anónimos y señales técnicas disponibles, cuando existan.' },
  { title: 'Comparación', text: 'Cada ventana se compara contra el comportamiento habitual de ese servicio, no contra un umbral fijo.' },
  { title: 'Validación', text: 'Diversidad de reportantes, persistencia y señales técnicas antes de confiar en una desviación.' },
  { title: 'Publicación del estado', text: 'Un estado prudente, nunca una afirmación categórica sin evidencia suficiente.' },
];

export default async function HomePage() {
  const [data, freshness] = await Promise.all([getHomeData(), getEngineFreshness()]);

  return (
    <>
      <HomeAutoRefresh />
      <JsonLd data={websiteJsonLd()} />

      {/* Portada breve y centrada en la búsqueda; la guía de uso vive en el pie (#ayuda). */}
      <section className="home-hero">
        <div className="container-page grid gap-8 pb-12 pt-10 sm:pb-14 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#7fe3d2]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#3fe0c4]" aria-hidden="true" />
              Monitoreo ciudadano · Venezuela
            </p>
            <h1 className="mt-3 max-w-2xl font-display text-[30px] font-bold leading-[1.08] tracking-tight sm:text-5xl">
              ¿Tu internet, banco o aplicación está fallando?
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7">
              Busca servicios, consulta reportes de otras personas y comparte un problema.
            </p>
            <form action="/servicios" className="mt-6 flex max-w-xl gap-2" role="search">
              <label htmlFor="hero-search" className="sr-only">Buscar un servicio</label>
              <input
                id="hero-search"
                name="q"
                type="search"
                placeholder="Ej. CANTV, Banesco, WhatsApp…"
                className="field h-12 rounded-xl px-4 text-base shadow-lg shadow-black/20"
              />
              <button type="submit" className="btn-primary h-12 shrink-0 rounded-xl px-5 text-base">
                Buscar
              </button>
            </form>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Categorías frecuentes">
              {HERO_CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={categoryHref(c.slug)} className="home-hero-chip inline-flex rounded-full px-3 py-1 text-xs font-medium transition-colors">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <dl className="grid grid-cols-2 gap-3" aria-label="Actividad reciente de reportes">
            <div className="home-hero-stat rounded-2xl px-4 py-3">
              <dt className="text-xs">Reportes (24h)</dt>
              <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{data.totals.reportsLast24h}</dd>
            </div>
            <div className="home-hero-stat rounded-2xl px-4 py-3">
              <dt className="text-xs">Incidentes activos</dt>
              <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{data.totals.incidentsOpen}</dd>
            </div>
          </dl>
        </div>
      </section>

      {freshness.state !== 'fresh' && (
        <div className="container-page pt-6">
          <EngineFreshnessNotice freshness={freshness} className="" />
        </div>
      )}

      {/* Incidentes activos */}
      {data.activeIncidents.length > 0 && (
        <section className="container-page pt-8" aria-labelledby="home-incidents-title">
          <div className="panel border-status-incident/40 p-5">
            <h2 id="home-incidents-title" className="font-display text-lg font-semibold">Incidentes activos</h2>
            <ul className="mt-3 divide-y divide-border">
              {data.activeIncidents.map((inc) => (
                <li key={inc.id} className="flex items-center justify-between gap-4 py-3">
                  <Link href={`/servicios/${inc.serviceSlug}`} className="font-medium hover:underline">
                    {inc.serviceName}
                  </Link>
                  <StatusBadge status={inc.status === 'confirmed' ? 'outage_high_confidence' : inc.status === 'high_confidence' ? 'outage_high_confidence' : inc.status === 'detected' ? 'outage_detected' : inc.status === 'recovering' ? 'recovering' : 'possible_outage'} size="sm" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Servicios de interés: cuadrícula responsive y tendencias reales de reportes. */}
      <section className="home-featured-band container-page pt-12" aria-labelledby="home-services-title">
        <div className="flex flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Explora el pulso</p>
            <h2 id="home-services-title" className="section-title mt-1">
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

        <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {data.featuredServices.map((service) => (
            <ServicePulseCard key={service.slug} service={service} />
          ))}
        </ul>
        <p className="mt-4 fine-print" aria-label="Cobertura de monitoreo verificable">
          Servicios con mediciones técnicas registradas en 24 h: <strong className="font-mono text-ink">{data.totals.servicesWithRecentTechnicalChecks}</strong>{' '}
          (solo no demostrativos; la medición no confirma disponibilidad). Las estrellas guardan favoritos solo en este dispositivo.
        </p>
      </section>

      {/* Plataformas internacionales: grupos curados en filas compactas; datos reales, sin garantía de disponibilidad. */}
      <section className="home-platform-band container-page pt-16" aria-labelledby="global-platforms-title">
        <p className="eyebrow">Plataformas internacionales</p>
        <h2 id="global-platforms-title" className="section-title mt-1">
          Correo, nube, juegos y servicios del mundo
        </h2>
        <p className="section-lead">
          Cloudflare, Gmail, Outlook, Fortnite y otras plataformas globales. Estar en el catálogo no significa que
          tengamos mediciones en todos los países; sin reportes suficientes verás «Sin datos suficientes».
        </p>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Ir a una categoría de plataformas globales">
          {data.globalServiceSections.map((section) => (
            <a key={section.id} href={`#global-${section.id}`} className="chip shrink-0">
              {section.title}
            </a>
          ))}
        </nav>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {data.globalServiceSections.map((section) => (
            <div key={section.id} id={`global-${section.id}`} className="panel scroll-mt-24 p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-3 px-2">
                <h3 className="font-display text-base font-semibold">{section.title}</h3>
                <Link href="/servicios" className="shrink-0 text-xs text-link-u">Directorio</Link>
              </div>
              <p className="mt-0.5 px-2 text-xs text-ink-muted">{section.description}</p>
              <ul className="mt-3 grid gap-0.5 sm:grid-cols-2">
                {section.services.map((service) => (
                  <PlatformRow key={service.slug} service={service} />
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 fine-print">
          Las cifras solo representan reportes efectivamente registrados. Los logotipos identifican a sus titulares y no
          implican afiliación, patrocinio ni validación de disponibilidad; los servicios sin archivo verificado muestran un
          identificador tipográfico.{' '}
          <Link href="/creditos-marcas" className="underline underline-offset-2 hover:text-ink">Fuentes y créditos de logotipos</Link>.
        </p>
      </section>

      <OfficialMicrosoftStatus />

      {/* Cómo funciona: metodología resumida y estado honesto de los datos */}
      <section className="container-page pt-16" aria-labelledby="home-method-title">
        <div className="panel overflow-hidden">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="border-b border-border bg-surface-2 p-6 lg:border-b-0 lg:border-r">
              <p className="eyebrow">Metodología</p>
              <h2 id="home-method-title" className="mt-1 font-display text-lg font-semibold">Cómo determinamos el estado de un servicio</h2>
              <h3 className="mt-5 text-sm font-semibold">Problemas más reportados</h3>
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
                <Link href={ROUTE.methodology.href} className="mt-5 inline-block text-sm text-link-u">
                  Leer la metodología completa →
                </Link>
              )}
            </div>
            <ol className="grid gap-px bg-border sm:grid-cols-2">
              {METHODOLOGY_STEPS.map((step, i) => (
                <li key={step.title} className="bg-surface p-5">
                  <span className="font-mono text-xs font-semibold text-accent">{String(i + 1).padStart(2, '0')}</span>
                  <p className="mt-1 font-semibold">{step.title}</p>
                  <p className="mt-1 text-sm leading-6 text-ink-muted">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}
