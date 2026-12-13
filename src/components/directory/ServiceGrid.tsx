'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useView } from './ViewToggle';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { FavoriteButton } from '@/components/home/FavoriteButton';
import { BrandMark } from '@/components/home/BrandMark';
import { FAVORITES_CHANGE_EVENT, browserFavoriteStorage, favoriteState } from '@/lib/favorites';
import type { DirectoryService } from '@/lib/queries/directory';

/**
 * `pageSize` limita cuántas entradas se pintan al cargar (el directorio completo
 * son 579: demasiado DOM para un móvil). Las páginas de categoría no lo usan, así
 * que cada ficha sigue enlazada en HTML rastreable desde /categorias/<slug>.
 */
export function ServiceGrid({ services, pageSize }: { services: DirectoryService[]; pageSize?: number }) {
  const view = useView();
  const [limit, setLimit] = useState(pageSize ?? Number.POSITIVE_INFINITY);
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [favoritesPersisted, setFavoritesPersisted] = useState(true);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    const update = () => {
      const snapshot = favoriteState.read(browserFavoriteStorage);
      setFavoriteSlugs(snapshot.slugs);
      setFavoritesPersisted(snapshot.persisted);
    };
    update();
    window.addEventListener('storage', update);
    window.addEventListener(FAVORITES_CHANGE_EVENT, update);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener(FAVORITES_CHANGE_EVENT, update);
    };
  }, []);

  const favoriteSet = useMemo(() => new Set(favoriteSlugs), [favoriteSlugs]);
  const savedInResults = services.filter((service) => favoriteSet.has(service.slug)).length;
  const filtered = favoritesOnly
    ? services.filter((service) => favoriteSet.has(service.slug))
    : services;
  const visible = favoritesOnly ? filtered : filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;

  if (services.length === 0) {
    return (
      <p className="rounded-xl border border-border p-8 text-center text-sm text-ink-muted" role="status">
        Ningún servicio coincide con estos filtros.
      </p>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          data-favorites-only
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly((current) => !current)}
          className={favoritesOnly ? 'btn-primary' : 'btn-ghost'}
        >
          <span aria-hidden="true">{favoritesOnly ? '★' : '☆'}</span>
          Solo favoritos
          <span className={favoritesOnly ? 'text-white/90' : 'text-ink-muted'}>({savedInResults})</span>
        </button>
        <p className="text-xs text-ink-muted" aria-live="polite" data-directory-results>
          Mostrando {visible.length} de {services.length} servicios
        </p>
      </div>

      {!favoritesPersisted && (
        <p className="mb-4 text-sm text-amber-800 dark:text-amber-200" role="status">
          No se pueden guardar favoritos en este navegador. Los cambios son temporales y se perderán al recargar.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-5 py-9 text-center" role="status">
          <p className="text-sm font-semibold">No hay favoritos en estos resultados</p>
          <p className="mt-2 text-sm text-ink-muted">
            Guarda servicios con la estrella o cambia los filtros de búsqueda.
            Los favoritos permanecen solo en este navegador.
          </p>
          <button type="button" className="btn-primary mt-4"
            onClick={() => setFavoritesOnly(false)}>Mostrar todos</button>
        </div>
      ) : view === 'list' ? (
        <ul className="dl" data-directory-list>
          {visible.map((s) => (
            <li key={s.slug} data-rapid-surge={s.surgeScore > 0 ? 'true' : 'false'}>
              <Link href={`/servicios/${encodeURIComponent(s.slug)}`} aria-label={`Ver estado y reportes de ${s.name}`} className="directory-service-link dl-a">
                <div className="dc-h">
                  <div data-directory-brand className="dl-logo">
                    <BrandMark slug={s.slug} name={s.name} categorySlug={s.categorySlug} />
                  </div>
                  <div className="min-w-0">
                    <p className="dc-n">{s.name}</p>
                    <p className="dc-c">{s.categoryName}</p>
                    {s.surgeScore > 0 && <p className="dc-s">↗ Reportes en aumento</p>}
                  </div>
                </div>
                <div className="dl-m">
                  <span className="dc-r">{s.reportsLast24h} rep. (24h)</span>
                  <StatusBadge status={s.status} size="sm" />
                </div>
              </Link>
              <div className="directory-favorite-action dl-x">
                <QuickReport slug={s.slug} name={s.name} />
                <FavoriteButton slug={s.slug} name={s.name} inline />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-directory-grid>
          {visible.map((s) => (
            <li key={s.slug} data-rapid-surge={s.surgeScore > 0 ? 'true' : 'false'} className="dc">
              <Link href={`/servicios/${encodeURIComponent(s.slug)}`} aria-label={`Ver estado y reportes de ${s.name}`} className="directory-service-link dc-a">
                <div className="dc-h">
                  <div data-directory-brand className="dc-logo">
                    <BrandMark slug={s.slug} name={s.name} categorySlug={s.categorySlug} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="dc-n">{s.name}</p>
                    <p className="dc-c">{s.categoryName}</p>
                    {s.surgeScore > 0 && <p className="dc-s">↗ Reportes en aumento</p>}
                  </div>
                </div>
                {s.description && <p className="dc-d">{s.description}</p>}
                <div className="dc-f">
                  <span className="dc-r">{s.reportsLast24h} reportes (24h)</span>
                  <StatusBadge status={s.status} size="sm" />
                </div>
              </Link>
              <div className="directory-favorite-action dc-x">
                <QuickReport slug={s.slug} name={s.name} />
                <FavoriteButton slug={s.slug} name={s.name} inline />
              </div>
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2" data-directory-more>
          <button type="button" className="btn-ghost" onClick={() => setLimit((n) => n + (pageSize ?? remaining))}>
            Mostrar {Math.min(pageSize ?? remaining, remaining)} más
          </button>
          <button type="button" className="btn-ghost" onClick={() => setLimit(Number.POSITIVE_INFINITY)}>
            Mostrar todos ({filtered.length})
          </button>
        </div>
      )}
    </>
  );
}

function QuickReport({ slug, name }: { slug: string; name: string }) {
  return (
    <Link href={`/servicios/${encodeURIComponent(slug)}#reportar`} aria-label={`Reportar falla de ${name}`} title={`Reportar falla de ${name}`} className="quick-report bg-red-600">
      <span aria-hidden="true" className="text-lg font-black leading-none">!</span>
    </Link>
  );
}
