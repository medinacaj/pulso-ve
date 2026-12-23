/** Marca de PulsoVE: cuadro amarillo de señal con el trazo del pulso en tinta. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="5" fill="#ffd60a" />
      <path d="M4 17h5l2.5-8 5 15 2.5-7H28" fill="none" stroke="#141414" strokeWidth="2.75" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}
