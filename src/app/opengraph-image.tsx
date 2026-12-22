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
          padding: 80, background: '#0b1725', color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <svg width="112" height="112" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="7" fill="#12395b" />
            <path d="M6 16h4l2-7 4 14 2-7h8" fill="none" stroke="#3fe0c4" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ display: 'flex', fontSize: 64 }}>PulsoVE</div>
        </div>
        <div style={{ display: 'flex', fontSize: 76, lineHeight: 1.15, maxWidth: 1000 }}>
          ¿Tu internet, banco o aplicación está fallando?
        </div>
        <div style={{ display: 'flex', fontSize: 34, color: '#7fe3d2' }}>
          Reportes ciudadanos de servicios en Venezuela
        </div>
      </div>
    ),
    size,
  );
}
