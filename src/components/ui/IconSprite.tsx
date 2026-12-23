/** Símbolos SVG reutilizados con <use href="#…">. Se monta una vez en el layout. */
export function IconSprite() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <symbol id="i-star" viewBox="0 0 24 24">
        <path
          d="m12 2.5 3 6.12 6.75.98-4.88 4.76 1.16 6.72L12 17.91l-6.03 3.17 1.15-6.72-4.87-4.76 6.74-.98L12 2.5Z"
          stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
        />
      </symbol>
      <symbol id="i-alert" viewBox="0 0 24 24">
        <path d="M12 3 2.5 20h19L12 3Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M12 10v4.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="17.2" r="1.3" fill="currentColor" />
      </symbol>
    </svg>
  );
}
