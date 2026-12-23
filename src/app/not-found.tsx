import type { Metadata } from 'next';
import Link from 'next/link';
import { ROUTE } from '@/lib/nav';

export const metadata: Metadata = { title: 'Página no encontrada' };

export default function NotFound() {
  return (
    <div className="container-page py-16 sm:py-24">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">No encontramos esta página</h1>
      <p className="section-lead">
        Puede que la dirección tenga un error o que el servicio ya no esté en el catálogo. Búscalo por su nombre.
      </p>
      <form action={ROUTE.services.href} role="search" className="mt-6 flex max-w-xl gap-2">
        <label htmlFor="not-found-search" className="sr-only">Buscar un servicio</label>
        <input id="not-found-search" name="q" type="search" placeholder="Ej. CANTV, Banesco, WhatsApp…" className="field" />
        <button type="submit" className="btn-primary shrink-0">Buscar</button>
      </form>
      <p className="mt-6 flex flex-wrap gap-2">
        <Link href={ROUTE.services.href} className="btn-ghost">Ver todos los servicios</Link>
        <Link href={ROUTE.home.href} className="btn-ghost">Ir al inicio</Link>
      </p>
    </div>
  );
}
