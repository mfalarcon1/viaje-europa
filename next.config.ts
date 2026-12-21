import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Rutas de la versión anterior (varios viajes, perfil, fechas del grupo y ventanas) que pueden estar
  // guardadas como acceso directo o en un mensaje viejo.
  async redirects() {
    return [
      { source: '/viajes', destination: '/', permanent: false },
      { source: '/viajes/nuevo', destination: '/', permanent: false },
      { source: '/perfil', destination: '/', permanent: false },
      { source: '/v/:tripId/fechas/grupo', destination: '/v/:tripId/calendario', permanent: false },
      { source: '/v/:tripId/fechas/ventanas', destination: '/v/:tripId/calendario', permanent: false },
    ];
  },
};

export default nextConfig;
