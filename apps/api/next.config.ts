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
  // LAT-001: bcryptjs también, para que esté en node_modules del paquete y lo encuentre el hilo de lib/auth/password.ts.
  // mysql2 (solo la copia desde el CRM) y pg se cargan con require() en Node; no deben pasar por el bundler.
  serverExternalPackages: ['mysql2', 'pg', 'bcryptjs'],
  // pacs-e1: Next pasa al servidor solo los primeros 10 MB si no se dice otra cosa, y la imagen llegaba vacía («No se
  // recibió ningún archivo»). El tope real lo pone proxy.ts (15 MB; 60 MB el collage).
  experimental: { proxyClientMaxBodySize: '60mb' },
  poweredByHeader: false,
  reactStrictMode: true,
  // Paquete autocontenido (.next/standalone) con solo los node_modules necesarios: es lo que se sube por FTP.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  // Cabeceras de seguridad en toda la app (auditoría H-04). Scripts solo propios + reCAPTCHA/Turnstile del login: sin
  // JavaScript en línea (los documentos que se abren aparte conectan sus botones con lib/ventanaDoc.ts). Estilos en línea
  // sí (React y los PDF los usan). Imágenes y archivos: siempre de Ecognia (des-2); ya no se conecta al CRM viejo.
  // 'wasm-unsafe-eval' solo permite compilar WebAssembly (no eval de JS): lo necesita la lectura local de cédula y
  // pasaporte (Tesseract y ZXing, servidos desde /ocr y el propio bundle). La cámara, solo para este sitio (pacientes-5).
  // La ubicación, igual: sin ella nadie puede ponchar desde el teléfono (pon-5).
  async headers() {
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'wasm-unsafe-eval' https://www.google.com https://www.gstatic.com https://challenges.cloudflare.com${hashesReporteAnual()}`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      // N1-09: ninguna imagen de otro sitio. El dominio va además de 'self' por las vistas previas aisladas (srcdoc), donde
      // algún navegador no reconoce 'self'
      "img-src 'self' https://ecognia.ecomedicc.do data: blob:",
      "connect-src 'self'",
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
          // Carlos (8-dic-2026): Ecognia es privada; ningún buscador la guarda ni la muestra (va con robots.txt)
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
        ],
      },
      // Plan de rendimiento, fase 1: el código y los estilos de la web llevan una huella en el nombre (Vite), así que
      // nunca cambian bajo el mismo nombre. El navegador los guarda un año y no vuelve a preguntar; una versión nueva
      // trae nombres nuevos desde index.html, que sigue sin guardarse (max-age=0 de Next).
      {
        source: '/assets/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // Logos e íconos de la marca (sin huella): un día, para no pedirlos en cada visita
      {
        source: '/marca/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
      },
    ];
  },
  async rewrites() {
    return {
      // Un solo sitio en SmarterASP: la SPA (apps/web) va en public/. Toda ruta que no sea /api ni un archivo
      // existente devuelve index.html para que React Router la resuelva.
      fallback: [
        // og-1: las páginas públicas llevan las etiquetas de la vista previa del enlace (WhatsApp no ejecuta JavaScript)
        { source: '/reservar', destination: '/api/publico/pagina/reservar' },
        { source: '/mi-cita', destination: '/api/publico/pagina/mi-cita' },
        { source: '/validar/:doc', destination: '/api/publico/pagina/validar/:doc' },
        // pon-3a: los relojes ZKTeco y compatibles (ADMS) siempre llaman a /iclock/… en la raíz del sitio
        { source: '/iclock/:ruta', destination: '/api/reloj/iclock/:ruta' },
        // SEG-C-001: /assets y /marca nunca devuelven la página (tienen caché larga); lo que no exista ahí es 404
        { source: '/:path((?!api/|assets/|marca/).*)', destination: '/index.html' },
      ],
    };
  },
};

export default config;
