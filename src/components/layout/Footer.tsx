import Link from 'next/link';
import { ROUTE, isRouteAvailable } from '@/lib/nav';
import { LogoMark } from '@/components/layout/Logo';

const FOOTER_LINKS = [ROUTE.methodology, ROUTE.statistics, ROUTE.incidents].filter(isRouteAvailable);

const STEPS = [
  { n: '1', title: 'Busca', text: 'Encuentra una plataforma por nombre o categoría.' },
  { n: '2', title: 'Revisa', text: 'Consulta su ficha, los reportes y el historial disponible.' },
  { n: '3', title: 'Reporta', text: 'Utiliza el botón rojo de la ficha para informar una falla.' },
];

export function Footer() {
  return (
    <footer className="pulsove-footer mt-20">
      <div className="container-page py-12">
        <section id="ayuda" className="scroll-mt-20" aria-labelledby="footer-help-title">
          <h2 id="footer-help-title" className="font-display text-2xl font-extrabold tracking-tight text-white">
            ¿Cómo usar PulsoVE?
          </h2>
          <p className="mt-1 text-sm text-[#c9c4ba]">
            Busca un servicio, revisa los reportes disponibles y comparte un problema cuando lo detectes.
          </p>
          <ol className="mt-6 grid gap-px overflow-hidden rounded-md bg-[#2c2b28] sm:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="bg-[#141414] p-5">
                <strong className="font-display text-base font-bold text-[#ffd60a]">{step.n} · {step.title}</strong>
                <p className="mt-1 text-sm leading-6 text-[#c9c4ba]">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-10 flex flex-col gap-6 border-t border-[#2c2b28] pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <Link href="/" className="inline-flex items-center gap-2 font-display text-lg font-extrabold tracking-tight !text-white">
              <LogoMark size={24} /> PulsoVE
            </Link>
            <p className="mt-3 text-xs leading-5 text-[#c9c4ba]">
              Plataforma independiente. No estamos afiliados a las empresas del catálogo.
              La ausencia de reportes no garantiza que un servicio funcione.
            </p>
          </div>
          <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link href="/servicios">Servicios</Link>
            {FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
            <Link href="/creditos-marcas">Logos y créditos</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
