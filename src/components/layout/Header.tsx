import Link from 'next/link';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { NavLinks } from '@/components/layout/NavLinks';
import { LogoMark } from '@/components/layout/Logo';
import { ROUTE, isRouteAvailable } from '@/lib/nav';

// Solo las páginas que existen (ver src/lib/nav.ts): un enlace a una página
// planificada sería un 404 en todas las páginas del sitio.
const NAV_LINKS = [ROUTE.services, ROUTE.map, ROUTE.incidents, ROUTE.statistics]
  .filter(isRouteAvailable)
  .map(({ href, label }) => ({ href, label }));

export function Header() {
  return (
    <header className="pulsove-header sticky top-0 z-40">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:gap-6 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="PulsoVE — Inicio">
          <LogoMark />
          <span className="hidden font-display text-[19px] font-extrabold tracking-tight text-white min-[400px]:inline">
            PulsoVE
          </span>
        </Link>

        {/* También en móvil: si no caben, los enlaces se desplazan en horizontal en vez de romper el encabezado. */}
        <nav aria-label="Principal" className="pulsove-nav flex h-full min-w-0 flex-1 items-stretch gap-3.5 overflow-x-auto whitespace-nowrap sm:gap-6">
          <NavLinks links={NAV_LINKS} />
        </nav>

        <form action="/servicios" className="hidden w-56 items-center xl:flex" role="search">
          <label htmlFor="header-search" className="sr-only">
            Buscar un servicio
          </label>
          <input id="header-search" name="q" type="search" placeholder="Buscar un servicio…" className="field py-1.5" />
        </form>

        <div className="flex shrink-0 items-center gap-1">
          <Link href="/servicios" className="btn-signal hidden px-3 py-1.5 lg:inline-flex">
            Reportar un problema
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
