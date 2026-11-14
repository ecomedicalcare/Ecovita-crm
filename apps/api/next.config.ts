import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // mysql2 (solo la copia desde el CRM) y pg se cargan con require() en Node; no deben pasar por el bundler.
  serverExternalPackages: ['mysql2', 'pg'],
  poweredByHeader: false,
  reactStrictMode: true,
  // Paquete autocontenido (.next/standalone) con solo los node_modules necesarios: es lo que se sube por FTP.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  async rewrites() {
    return {
      // Un solo sitio en SmarterASP: la SPA (apps/web) va en public/. Toda ruta que no sea /api ni un archivo
      // existente devuelve index.html para que React Router la resuelva.
      fallback: [{ source: '/:path((?!api/).*)', destination: '/index.html' }],
    };
  },
};

export default config;
