import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getServiceDetailData } from '@/lib/queries/service-detail';
import { getServiceBySlug } from '@/lib/queries/services';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ReportForm } from '@/components/service/ReportForm';
import { BrandMark } from '@/components/home/BrandMark';
import { ServiceHistoryChart } from '@/components/service/ServiceHistoryChart';
import { TechnicalHistoryChart } from '@/components/service/TechnicalHistoryChart';
import { TopIssuesBreakdown } from '@/components/service/TopIssuesBreakdown';
import { ServiceComments } from '@/components/service/ServiceComments';
import { getServiceProfile } from '@/lib/catalog/service-profiles';
import { getTurnstileSiteKey } from '@/lib/security/turnstile';
import { EngineFreshnessNotice } from '@/components/ui/EngineFreshnessNotice';
import { getEngineFreshness } from '@/lib/queries/engine';
import { ROUTE, categoryHref, serviceHref } from '@/lib/nav';
import { JsonLd } from '@/components/ui/JsonLd';
import { breadcrumbJsonLd } from '@/lib/seo';
import { suggestStateCode } from '@/lib/geo';

function formatDateTime(date: Date | null) {
  if (!date) return null;
  return new Intl.DateTimeFormat('es-VE', {
    timeZone: 'America/Caracas',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const INCIDENT_STATUS_LABELS: Record<string, string> = {
  possible: 'Posible interrupción',
  detected: 'Interrupción detectada',
  high_confidence: 'Interrupción de alta confianza',
  confirmed: 'Confirmado por el proveedor',
  recovering: 'En recuperación',
  resolved: 'Resuelto',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service || !service.active) return { title: 'Servicio no encontrado' };
  return {
    // El layout añade « | PulsoVE » (antes salía duplicado).
    title: `Reportes de ${service.name}`,
    alternates: { canonical: `/servicios/${encodeURIComponent(service.slug)}` },
    description: `${service.name}: ${(service.description || service.category.name).replace(/\.+$/, '')}. Consulta reportes e incidentes registrados, sin confundirlos con disponibilidad confirmada.`,
  };
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getServiceDetailData(slug);
  if (!data) notFound();

  const { service, statusDetail, issueTypeOptions, issueBreakdown, recentIncidents, timelineIncidents, affectedStates, allStates, history, approvedComments } = data;
  const profile = getServiceProfile({slug: service.slug, name: service.name, categorySlug: service.category.slug, categoryName: service.category.name, description: service.description});

  const freshness = await getEngineFreshness();

  return (
    <div className="container-page py-8">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Todos los servicios', path: ROUTE.services.href },
          { name: service.category.name, path: categoryHref(service.category.slug) },
          { name: service.name, path: serviceHref(service.slug) },
        ])}
      />
      <EngineFreshnessNotice freshness={freshness} className="mb-5" />
      {/* Ficha editorial y estado, independientes de las mediciones. */}
      <nav aria-label="Ruta de navegación" className="mb-5 text-sm text-ink-muted">
        <Link href="/servicios" className="underline underline-offset-2 hover:text-ink">Todos los servicios</Link>
        <span aria-hidden="true" className="px-2">/</span>
        <Link href={categoryHref(service.category.slug)} className="underline underline-offset-2 hover:text-ink">{service.category.name}</Link>
        <span aria-hidden="true" className="px-2">/</span>{service.name}
      </nav>
      <header className="service-detail-panel panel p-5 sm:p-7">
        {/* Móvil: logotipo y botón de reporte en la primera fila; la ficha ocupa todo el ancho debajo. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="col-start-1 row-start-1 h-16 w-20 shrink-0 rounded-xl bg-white p-1.5 shadow-[0_0_0_1px_rgb(var(--border))] sm:h-24 sm:w-28 sm:p-2">
            <BrandMark slug={service.slug} name={service.name} categorySlug={service.category.slug} />
          </div>
          <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <p className="eyebrow">{profile.type}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{service.name}</h1>
              <StatusBadge status={statusDetail.status} />
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-muted">{profile.description}</p>
            {service.description?.includes('Referencia solicitada: Chile') && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                Esta plataforma figura en el catálogo solicitado para Chile. El formulario geográfico de PulsoVE
                actualmente utiliza estados de Venezuela: no representa un monitoreo local ni disponibilidad verificada en Chile.
              </p>
            )}
            {service.description?.includes('servicio descontinuado') && (
              <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs leading-5 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                Servicio histórico descontinuado. Se conserva como referencia editorial; no interpretar esta ficha
                como una plataforma actualmente operativa.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Etiquetas">
              {profile.tags.map((tag) => <span key={tag} className="chip text-ink-muted">{tag}</span>)}
            </div>
          </div>
          <a href="#reportar" className="col-start-2 row-start-1 self-center justify-self-end inline-flex shrink-0 items-center sm:col-start-3 sm:self-start justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-md active:translate-y-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 motion-reduce:transform-none">
            ! Reportar falla
          </a>
        </div>

        <dl className="mt-6 grid gap-3 border-t border-border pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-xs text-ink-muted">Empresa / proveedor</dt>
            <dd className="mt-1 font-semibold">{profile.provider ?? 'Por verificar'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Tipo de plataforma</dt>
            <dd className="mt-1 font-semibold">{profile.type}</dd></div>
          <div><dt className="text-xs text-ink-muted">Confianza del estado</dt>
            <dd className="mt-1 font-semibold">{statusDetail.confidence === null ? 'Sin datos suficientes' : Math.round(statusDetail.confidence) + '/100'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Última señal procesada</dt>
            <dd className="mt-1 font-semibold">{formatDateTime(statusDetail.lastUpdated) ?? 'Sin registros'}</dd></div>
        </dl>
        {statusDetail.officiallyConfirmed && <p className="mt-4 text-sm font-semibold text-status-incident">Incidente confirmado por el proveedor.</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {service.officialUrl && <a href={service.officialUrl} target="_blank" rel="noopener noreferrer" className="text-link underline-offset-2 hover:underline">Visitar sitio oficial verificado</a>}
          <a href="#comentarios" className="font-semibold text-link underline-offset-2 hover:underline">
            Leer o escribir comentarios
          </a>
        </div>
        {service.isDemo && <p className="mt-4 rounded-md border border-border px-3 py-2 text-xs text-ink-muted">Servicio del catálogo demostrativo: no confirma que PulsoVE disponga de mediciones técnicas de este proveedor.</p>}
        {service.category.slug === 'apuestas-y-loterias' && (
          <p className="mt-3 rounded border border-border bg-bg px-3 py-2 text-xs text-ink-muted">
            PulsoVE solo informa de disponibilidad técnica. Su inclusión no promueve ni confirma autorización del servicio.
          </p>
        )}
      </header>

      <section className="service-detail-panel panel mt-6 p-5 sm:p-7" aria-labelledby="company-overview-title">
        <h2 id="company-overview-title" className="font-display text-xl font-semibold">Acerca de la empresa y el servicio</h2>
        <p className="mt-3 max-w-4xl text-sm leading-7 text-ink-muted">{profile.companyOverview}</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">Principales productos y usos</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">
              {profile.mainUses.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Cómo interpretar las incidencias</h3>
            <p className="mt-2 text-sm leading-6 text-ink-muted">{profile.monitoringContext}</p>
          </div>
        </div>
        <p className="mt-5 border-t border-border pt-4 text-xs text-ink-muted">
          {profile.sourceUrl ? (
            <>Información editorial contrastada con una <a href={profile.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-link underline underline-offset-2">fuente del proveedor</a>. La fuente describe el producto, no su disponibilidad actual.</>
          ) : (
            'La reseña corporativa individual aún no tiene una fuente verificada: no se presenta como información oficial del proveedor.'
          )}
        </p>
      </section>

      <div className="mt-6">
        <ServiceHistoryChart serviceName={service.name} history={history} observations={timelineIncidents.map((incident) => ({
          id: incident.id,
          timestamp: incident.startedAt.toISOString(),
          status: incident.status,
          summary: incident.summary,
          severity: incident.severity,
          officiallyConfirmed: incident.officiallyConfirmed,
        }))} />
      </div>

      <TechnicalHistoryChart serviceSlug={service.slug} initial={data.technicalHistory} catalogOnly={service.isDemo} />

      <ServiceComments serviceSlug={service.slug} comments={approvedComments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      }))} />

      {/* Reportar */}
      <section id="reportar" className="mt-8 scroll-mt-24" aria-labelledby="reportar-title">
        <h2 id="reportar-title" className="font-display text-lg font-semibold">Reportar una falla de {service.name}</h2>
        <p className="mt-1 text-sm text-ink-muted">Selecciona el problema y tu estado, acepta la declaración y envía. Puedes añadir detalles opcionales.</p>
        <div className="mt-4">
          <ReportForm
            serviceSlug={service.slug}
            issueTypes={issueTypeOptions}
            states={allStates}
            suggestedStateCode={suggestStateCode(await headers(), new Set(allStates.map((s) => s.code)))}
            turnstileSiteKey={getTurnstileSiteKey()}
          />
        </div>
      </section>

      {/* Ranking temporal a partir de reportes válidos, nunca porcentajes inventados. */}
      <TopIssuesBreakdown rows={issueBreakdown} />

      {/* Actividad geográfica */}
      {affectedStates.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-lg font-semibold">Actividad geográfica</h2>
          <p className="mt-1 text-sm text-ink-muted">Reportes agregados por estado — nunca ubicaciones individuales.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {affectedStates.map((s) => (
              <li key={s.code} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                <span>{s.name}</span>
                <span className="font-mono text-ink-muted tabular-nums">{s.reports}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Incidentes recientes */}
      <section className="mt-10">
        <h2 className="font-display text-lg font-semibold">Incidentes recientes</h2>
        {recentIncidents.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">Sin incidentes registrados para este servicio todavía.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {recentIncidents.map((inc) => (
              <li key={inc.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-medium">{INCIDENT_STATUS_LABELS[inc.status] ?? inc.status}</p>
                  <p className="text-ink-muted">
                    {formatDateTime(inc.startedAt)}
                    {inc.endedAt ? ` – ${formatDateTime(inc.endedAt)}` : ' – en curso'}
                  </p>
                </div>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  confianza {Math.round(inc.confidence)}/100
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
