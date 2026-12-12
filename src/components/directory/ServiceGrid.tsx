'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useView } from './ViewToggle';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { FavoriteButton } from '@/components/home/FavoriteButton';
import { BrandMark } from '@/components/home/BrandMark';
import { FAVORITES_CHANGE_EVENT, browserFavoriteStorage, favoriteState } from '@/lib/favorites';
import type { DirectoryService } from '@/lib/queries/directory';

export function ServiceGrid({ services }: { services: DirectoryService[] }) {
  const view = useView();
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [favoritesPersisted, setFavoritesPersisted] = useState(true);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const favoriteFilter = useRef<HTMLButtonElement>(null);
  const resultsList = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const update = () => {
      const snapshot = favoriteState.read(browserFavoriteStorage);
      if (favoritesOnly) {
        const card = document.activeElement?.closest<HTMLLIElement>('[data-directory-service]');
        const slug = card?.dataset.directoryService;
        // A storage update can remove the focused item even from another tab.
        if (card && slug && resultsList.current?.contains(card) && !snapshot.slugs.includes(slug)) {
          favoriteFilter.current?.focus();
        }
      }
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
  }, [favoritesOnly]);

  const favoriteSet = useMemo(() => new Set(favoriteSlugs), [favoriteSlugs]);
  const savedInResults = services.filter((service) => favoriteSet.has(service.slug)).length;
  const visible = favoritesOnly
    ? services.filter((service) => favoriteSet.has(service.slug))
    : services;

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
          ref={favoriteFilter}
          data-favorites-only
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly((current) => !current)}
          className={`inline-flex scroll-mt-16 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pulse-500 ${favoritesOnly
            ? 'border-pulse-600 bg-pulse-600 text-white'
            : 'border-border bg-surface text-ink hover:bg-bg'}`}
        >
          <span aria-hidden="true">☆</span>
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
          <button type="button" className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            onClick={() => {
              setFavoritesOnly(false);
              favoriteFilter.current?.focus();
            }}>Mostrar todos</button>
        </div>
      ) : view === 'list' ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface" ref={resultsList} data-directory-list>
          {visible.map((s) => (
            <li key={s.slug} data-directory-service={s.slug} data-rapid-surge={s.surgeScore > 0 ? 'true' : 'false'} className="relative flex min-w-0 items-center transition-colors hover:bg-bg">
              <div className="flex min-w-0 flex-1 flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div data-directory-brand className="h-10 w-12 shrink-0 rounded-lg bg-white p-1 shadow-sm">
                    <BrandMark slug={s.slug} name={s.name} categorySlug={s.categorySlug} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold">
                      <Link
                        href={`/servicios/${encodeURIComponent(s.slug)}`}
                        aria-label={`Ver estado y reportes de ${s.name}`}
                        className="directory-service-link"
                      >
                        <span className="block truncate">{s.name}</span>
                      </Link>
                    </p>
                    <p className="truncate text-xs text-ink-muted">{s.categoryName}</p>
                    {s.surgeScore > 0 && <p className="mt-1 text-xs font-medium text-brand-600">↗ Reportes en aumento</p>}
                  </div>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2 pl-[60px] sm:shrink-0 sm:justify-end sm:gap-3 sm:pl-0">
                  <span className="font-mono text-xs text-ink-muted tabular-nums">{s.reportsLast24h} rep. (24h)</span>
                  <StatusBadge status={s.status} size="sm" />
                </div>
              </div>
              <div className="directory-favorite-action relative z-20 flex shrink-0 items-center gap-1 pr-2">
                <Link href={`/servicios/${encodeURIComponent(s.slug)}#reportar`}
                  aria-label={`Reportar falla de ${s.name}`} title={`Reportar falla de ${s.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500">
                  <span aria-hidden="true" className="text-xl font-black leading-none">!</span>
                </Link>
                <FavoriteButton slug={s.slug} name={s.name} inline />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" ref={resultsList} data-directory-grid>
          {visible.map((s) => (
            <li key={s.slug} data-directory-service={s.slug} data-rapid-surge={s.surgeScore > 0 ? 'true' : 'false'} className="relative flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-sm transition-[box-shadow,background-color] hover:bg-bg hover:shadow-md">
              <div className="flex min-w-0 flex-1 flex-col gap-3 px-4 pb-2 pt-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div data-directory-brand className="h-16 w-[72px] shrink-0 rounded-lg bg-white p-1 shadow-sm">
                    <BrandMark slug={s.slug} name={s.name} categorySlug={s.categorySlug} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">
                      <Link
                        href={`/servicios/${encodeURIComponent(s.slug)}`}
                        aria-label={`Ver estado y reportes de ${s.name}`}
                        className="directory-service-link"
                      >
                        <span className="line-clamp-2">{s.name}</span>
                      </Link>
                    </p>
                    <p className="mt-1 truncate text-xs text-ink-muted">{s.categoryName}</p>
                    {s.surgeScore > 0 && <p className="mt-1 text-xs font-medium text-brand-600">↗ Reportes en aumento</p>}
                  </div>
                </div>
                {s.description && <p className="line-clamp-2 text-sm text-ink-muted">{s.description}</p>}
                <div className="mt-auto flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs text-ink-muted tabular-nums">{s.reportsLast24h} reportes (24h)</p>
                  <StatusBadge status={s.status} size="sm" />
                </div>
              </div>
              <div className="directory-favorite-action relative z-20 flex items-center justify-end gap-2 px-3 pb-2">
                <Link href={`/servicios/${encodeURIComponent(s.slug)}#reportar`}
                  aria-label={`Reportar falla de ${s.name}`} title={`Reportar falla de ${s.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500">
                  <span aria-hidden="true" className="text-xl font-black leading-none">!</span>
                </Link>
                <FavoriteButton slug={s.slug} name={s.name} inline />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
