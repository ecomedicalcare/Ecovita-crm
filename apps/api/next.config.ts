import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Hash de los scripts del «Reporte anual offline» (agenda/reporte/plantilla.html). La pestaña que lo abre es un blob: que
 * hereda esta CSP; sin estos hashes sus scripts no corren y se quedaba «cargando». Solo esos scripts exactos quedan
 * permitidos (los datos van en un JSON que no se ejecuta). Se calculan al compilar desde la plantilla.
 */
function hashesReporteAnual(): string {
  try {
    const html = readFileSync(path.join(__dirname, '../web/src/modulos/agenda/reporte/plantilla.html'), 'utf8');
    return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => ` 'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`).join('');
  } catch { return ''; }
}

const config: NextConfig = {
  // mysql2 (solo la copia desde el CRM) y pg se cargan con require() en Node; no deben pasar por el bundler.
  serverExternalPackages: ['mysql2', 'pg'],
  poweredByHeader: false,
  reactStrictMode: true,
  // Paquete autocontenido (.next/standalone) con solo los node_modules necesarios: es lo que se sube por FTP.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  // Cabeceras de seguridad en toda la app (auditoría H-04). Scripts solo propios + reCAPTCHA/Turnstile del login: sin
  // JavaScript en línea (los documentos que se abren aparte conectan sus botones con lib/ventanaDoc.ts). Estilos en línea
  // sí (React y los PDF los usan). Imágenes: las del CRM PHP (logos, fotos, firmas) mientras convivan.
  // 'wasm-unsafe-eval' solo permite compilar WebAssembly (no eval de JS): lo necesita la lectura local de cédula y
  // pasaporte (Tesseract y ZXing, servidos desde /ocr y el propio bundle). La cámara, solo para este sitio (pacientes-5).
  async headers() {
    const crm = (process.env.CRM_PUBLICO_URL || 'https://ecomedicc.do').replace(/\/$/, '');
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'wasm-unsafe-eval' https://www.google.com https://www.gstatic.com https://challenges.cloudflare.com${hashesReporteAnual()}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${crm} https://api.open-meteo.com`,
      "frame-src 'self' blob: https://www.google.com https://recaptcha.google.com https://challenges.cloudflare.com",
      "worker-src 'self' blob:",
      "media-src 'self' blob: data:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join('; ');
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), payment=(), usb=(), geolocation=(self)' },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      // Un solo sitio en SmarterASP: la SPA (apps/web) va en public/. Toda ruta que no sea /api ni un archivo
      // existente devuelve index.html para que React Router la resuelva.
      fallback: [{ source: '/:path((?!api/).*)', destination: '/index.html' }],
    };
  },
};

export default config;
