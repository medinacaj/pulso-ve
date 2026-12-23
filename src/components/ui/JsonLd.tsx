import { serializeJsonLd } from '@/lib/seo';

/** Datos estructurados. No pinta nada si `data` es null (sin dominio configurado). */
export function JsonLd({ data }: { data: object | null }) {
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
