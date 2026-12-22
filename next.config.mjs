/**
 * Cabeceras de seguridad para todas las respuestas. La CSP se limita a directivas que
 * no dependen de scripts: Next y el script del tema usan scripts en línea, y una
 * `script-src` estricta exigiría nonces por petición.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  // Los navegadores la ignoran en HTTP; sin includeSubDomains para no afectar a otros subdominios.
  { key: 'Strict-Transport-Security', value: 'max-age=15552000' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // bcryptjs usa un binding que no debe quedar en el bundle de Server
  // Components. En Next 16 esta opción vive en la raíz, ya no bajo
  // `experimental` (cambió al subir de la 14.2 a la 16.3 en la Etapa 1).
  serverExternalPackages: ['bcryptjs'],
  // La clave `eslint` en next.config ya no es válida en Next 16 (ver aviso
  // del propio `next dev`). No hay eslint.config.js en el proyecto todavía
  // — pendiente real, no resuelto aquí (ver docs/00-PLAN-MAESTRO.md).
};

export default nextConfig;
