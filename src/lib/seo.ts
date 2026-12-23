/** Configuración SEO explícita. Nunca indexar demos/despliegues sin URL aprobada. */
export function siteUrl(env: Record<string, string | undefined> = process.env): URL | null {
  const value = (env.SITE_URL || '').trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
        || url.pathname !== '/' || url.hostname === 'localhost') return null;
    return url;
  } catch { return null; }
}

export function indexable(env: Record<string, string | undefined> = process.env): boolean {
  return env.PUBLIC_INDEXABLE === 'true' && !!siteUrl(env);
}

export function canonical(pathname: string, env: Record<string, string | undefined> = process.env): string | null {
  const base = siteUrl(env);
  if (!base || !pathname.startsWith('/') || pathname.startsWith('//') || pathname.includes('?')
      || pathname.includes('#')) return null;
  return new URL(pathname, base).toString();
}

export interface Crumb {
  name: string;
  path: string;
}

/** Ruta de navegación para buscadores. `null` sin dominio: los elementos exigen URL absoluta. */
export function breadcrumbJsonLd(crumbs: readonly Crumb[], env: Record<string, string | undefined> = process.env) {
  const items = crumbs.map(({ name, path }, i) => ({
    '@type': 'ListItem', position: i + 1, name, item: canonical(path, env),
  }));
  if (items.length === 0 || items.some((item) => !item.item)) return null;
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items };
}

export function websiteJsonLd(env: Record<string, string | undefined> = process.env) {
  const url = canonical('/', env);
  return url ? { '@context': 'https://schema.org', '@type': 'WebSite', name: 'PulsoVE', url, inLanguage: 'es-VE' } : null;
}

/** JSON apto para incrustar en <script>: un nombre con «</script>» no puede cerrarlo. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
