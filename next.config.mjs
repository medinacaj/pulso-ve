/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // bcryptjs usa un binding que no debe quedar en el bundle de Server
  // Components. En Next 16 esta opción vive en la raíz, ya no bajo
  // `experimental` (cambió al subir de la 14.2 a la 16.3 en la Etapa 1).
  serverExternalPackages: ['bcryptjs'],
  // En Next 16, `npm run lint` ejecuta ESLint fuera de la compilación.
};

export default nextConfig;
