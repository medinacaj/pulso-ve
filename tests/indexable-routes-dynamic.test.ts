import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROUTE, isRouteAvailable } from '../src/lib/nav';

/**
 * El layout calcula `robots` (index/noindex) y `metadataBase` (canonical absoluto)
 * leyendo SITE_URL y PUBLIC_INDEXABLE. Una página prerenderizada en el build guarda
 * los valores de ese momento: si el build no tenía esas variables, en producción
 * seguiría con `noindex` y canonical relativo mientras el sitemap la anuncia.
 * Toda página del sitemap (las rutas de ROUTE) debe renderizarse por petición.
 */
describe('rutas indexables: indexación decidida en tiempo de ejecución', () => {
  for (const [key, route] of Object.entries(ROUTE).filter(([, r]) => isRouteAvailable(r))) {
    it(`ROUTE.${key} (${route.href}) exporta dynamic = 'force-dynamic'`, () => {
      const file = join(process.cwd(), 'src', 'app', route.href === '/' ? '' : route.href, 'page.tsx');
      expect(readFileSync(file, 'utf8')).toMatch(/export const dynamic\s*=\s*['"]force-dynamic['"]/);
    });
  }
});
