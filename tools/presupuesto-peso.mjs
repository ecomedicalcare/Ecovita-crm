#!/usr/bin/env node
/**
 * Presupuesto de peso de la carga inicial (auditoría de carga #4, 26-nov-2026). Lee apps/web/dist/index.html (tras
 * `vite build`) y mide, comprimido con gzip, el JS y el CSS de entrada que bloquean el primer pintado. Si se pasan del
 * tope, falla: el CSS de un módulo va en su módulo (kit/estilos/modulos/) y lo pesado se carga con import() al usarse.
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

// CSS: una sola hoja para todo el CRM (Carlos, 28-dic-2026): ≈ 130 KB que el navegador guarda y no vuelve a pedir al
// cambiar de módulo. Antes eran 85 KB al entrar y 96 KB más en cada módulo grande, con 218 KB repetidos.
const DIST = 'apps/web/dist', TOPE = { js: 300, css: 140 }; // KB gzip
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const pesos = { js: 0, css: 0 };
for (const [, ruta] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)) {
  const tipo = ruta.endsWith('.css') ? 'css' : 'js';
  pesos[tipo] += gzipSync(readFileSync(join(DIST, ruta))).length / 1024;
}
let mal = false;
for (const t of ['js', 'css']) {
  const ok = pesos[t] <= TOPE[t];
  mal ||= !ok;
  console.log(`${ok ? '✓' : '✗'} ${t.toUpperCase()} inicial: ${pesos[t].toFixed(0)} KB gzip (tope ${TOPE[t]} KB)`);
}
if (mal) { console.error('La carga inicial pasó su presupuesto: mueve el CSS o el código del módulo a su módulo.'); process.exit(1); }
