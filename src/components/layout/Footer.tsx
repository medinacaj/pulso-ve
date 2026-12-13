import Link from 'next/link';
import { ROUTE, isRouteAvailable } from '@/lib/nav';

const FOOTER_LINKS = [ROUTE.methodology, ROUTE.statistics, ROUTE.incidents].filter(isRouteAvailable);

const STEPS = [
  { n: '1', title: 'Busca', text: 'Encuentra una plataforma por nombre o categoría.' },
  { n: '2', title: 'Revisa', text: 'Consulta su ficha, los reportes y el historial disponible.' },
  { n: '3', title: 'Reporta', text: 'Utiliza el botón rojo de la ficha para informar una falla.' },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border bg-surface">
      <div className="container-page py-10">
        <section id="ayuda" className="scroll-mt-20" aria-labelledby="footer-help-title">
          <h2 id="footer-help-title" className="font-display text-lg font-semibold tracking-tight">
            ¿Cómo usar PulsoVE?
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Busca un servicio, revisa los reportes disponibles y comparte un problema cuando lo detectes.
          </p>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="flex gap-3 rounded-xl bg-surface-2 p-4">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-white">
                  {step.n}
                </span>
                <div>
                  <strong className="text-sm font-semibold text-ink">{step.n} · {step.title}</strong>
                  <p className="mt-0.5 text-xs leading-5 text-ink-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-8 flex flex-col gap-5 border-t border-border pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <Link href="/" className="font-display text-base font-bold tracking-tight text-ink">
              Pulso<span className="text-accent">VE</span>
            </Link>
            <p className="mt-2 fine-print">
              Plataforma independiente. No estamos afiliados a las empresas del catálogo.
              La ausencia de reportes no garantiza que un servicio funcione.
            </p>
          </div>
          <nav aria-label="Pie de página" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/servicios" className="text-ink-muted hover:text-ink">Servicios</Link>
            {FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="text-ink-muted hover:text-ink">
                {link.label}
              </Link>
            ))}
            <Link href="/creditos-marcas" className="text-ink-muted hover:text-ink">
              Logos y créditos
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
