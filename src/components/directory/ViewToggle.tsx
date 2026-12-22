'use client';

import { useState, createContext, useContext } from 'react';

type View = 'cards' | 'list';
const ViewContext = createContext<View>('cards');
export const useView = () => useContext(ViewContext);

export function ViewToggleProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<View>('cards');
  return (
    <div>
      <div className="flex justify-end pb-3">
        <div className="segmented" role="group" aria-label="Vista del directorio">
        {(['cards', 'list'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            aria-pressed={view === v}
          >
            {v === 'cards' ? 'Tarjetas' : 'Lista'}
          </button>
        ))}
        </div>
      </div>
      <ViewContext.Provider value={view}>{children}</ViewContext.Provider>
    </div>
  );
}
