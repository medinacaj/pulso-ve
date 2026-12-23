import { ImageResponse } from 'next/og';

export const alt = 'PulsoVE: monitoreo ciudadano de servicios en Venezuela';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Imagen que muestran WhatsApp, X, Telegram, etc. al compartir cualquier enlace. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: 80, background: '#f4f1ea', color: '#141414', borderBottom: '24px solid #ffd60a',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <svg width="112" height="112" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="5" fill="#ffd60a" />
            <path d="M4 17h5l2.5-8 5 15 2.5-7H28" fill="none" stroke="#141414" strokeWidth="2.75" strokeLinecap="square" strokeLinejoin="miter" />
          </svg>
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 800 }}>PulsoVE</div>
        </div>
        <div style={{ display: 'flex', fontSize: 80, lineHeight: 1.05, maxWidth: 1040, fontWeight: 800, letterSpacing: -2 }}>
          ¿Tu internet, banco o aplicación está fallando?
        </div>
        <div style={{ display: 'flex', fontSize: 34, color: '#57534c' }}>
          Reportes ciudadanos de servicios en Venezuela
        </div>
      </div>
    ),
    size,
  );
}
