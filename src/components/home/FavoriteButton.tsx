'use client';

import { useEffect, useState } from 'react';
import { FAVORITES_CHANGE_EVENT, browserFavoriteStorage, favoriteState } from '@/lib/favorites';

export function FavoriteButton({ slug, name, inline = false }: { slug: string; name: string; inline?: boolean }) {
  const [isFavorite, setIsFavorite] = useState(false);
  const [persisted, setPersisted] = useState(true);

  useEffect(() => {
    const read = () => {
      const snapshot = favoriteState.read(browserFavoriteStorage);
      setIsFavorite(snapshot.slugs.includes(slug));
      setPersisted(snapshot.persisted);
    };
    read();
    window.addEventListener('storage', read);
    window.addEventListener(FAVORITES_CHANGE_EVENT, read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener(FAVORITES_CHANGE_EVENT, read);
    };
  }, [slug]);

  const onToggle = () => {
    const updated = favoriteState.toggle(browserFavoriteStorage, slug);
    setIsFavorite(updated.slugs.includes(slug));
    setPersisted(updated.persisted);
    // Keep repeated cards and the directory filter in sync, even in memory-only mode.
    window.dispatchEvent(new Event(FAVORITES_CHANGE_EVENT));
  };

  return (
    <button
      type="button"
      aria-label={isFavorite ? `Quitar ${name} de favoritos` : `Añadir ${name} a favoritos`}
      aria-pressed={isFavorite}
      title={!persisted ? 'Favoritos temporales: no se guardarán al recargar' : isFavorite ? 'Quitar de favoritos' : 'Guardar favorito en este navegador'}
      onClick={onToggle}
      className={inline ? 'fav relative' : 'fav absolute right-3 top-3 z-10 sm:right-4 sm:top-4'}
    >
      {/* Símbolo compartido (IconSprite en el layout): evita repetir el trazo en cientos de tarjetas. */}
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'}>
        <use href="#i-star" />
      </svg>
      {!persisted && <span className="sr-only" role="status">Favoritos temporales: no se guardarán al recargar esta página.</span>}
    </button>
  );
}
