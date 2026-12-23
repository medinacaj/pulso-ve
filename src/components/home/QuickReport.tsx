import Link from 'next/link';

/**
 * Acceso directo al formulario de reporte de un servicio. Lleva texto visible
 * («Reportar») además del icono: un símbolo solo no dice qué hace el botón.
 * El nombre accesible incluye el servicio y empieza por el texto visible.
 */
export function QuickReport({ slug, name }: { slug: string; name: string }) {
  return (
    <Link
      href={`/servicios/${encodeURIComponent(slug)}#reportar`}
      aria-label={`Reportar falla de ${name}`}
      className="quick-report"
    >
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
        <use href="#i-alert" />
      </svg>
      <span aria-hidden="true">Reportar</span>
    </Link>
  );
}
