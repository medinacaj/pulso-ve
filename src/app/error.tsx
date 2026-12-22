'use client';

import { useEffect } from 'react';

/**
 * Fallo al preparar una página (normalmente, la base de datos no responde). En
 * producción Next solo entrega al navegador un código (`digest`), nunca el detalle.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page py-16 sm:py-24" role="alert">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">No pudimos cargar esta página</h1>
      <p className="section-lead">
        El problema es de PulsoVE, no del servicio que estabas consultando. Vuelve a intentarlo en unos segundos.
      </p>
      <button type="button" onClick={() => retry()} className="btn-primary mt-6">Reintentar</button>
    </div>
  );
}
