import Link from 'next/link';
import { ROUTE } from '@/lib/nav';

export default function NotFound() {
  return (
    <section
      aria-labelledby="pagina-no-encontrada"
      className="mx-auto max-w-3xl px-5 py-12 sm:px-6 sm:py-20"
    >
      <p className="font-mono text-sm font-semibold text-ink-muted">Error 404</p>
      <h1
        id="pagina-no-encontrada"
        className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl"
      >
        Página no encontrada
      </h1>
      <p className="mt-3 max-w-prose text-ink-muted">
        Si buscabas un servicio, abre el directorio y búscalo por su nombre.
      </p>
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
        <Link
          href={ROUTE.services.href}
          className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-surface px-4 font-semibold text-ink"
        >
          Ir al directorio de servicios
        </Link>
        <Link
          href={ROUTE.home.href}
          className="inline-flex min-h-[44px] items-center font-medium text-ink underline underline-offset-4"
        >
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}
