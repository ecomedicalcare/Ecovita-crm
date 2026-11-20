#!/usr/bin/env node
// Motor de lectura de cédula y pasaporte (pacientes-5): copia desde node_modules a apps/web/public/ocr/ lo que el
// navegador descarga una vez y solo al usarlo, servido desde Ecognia (sin CDN, por la CSP): el worker de Tesseract,
// sus núcleos WASM (con y sin SIMD; el navegador elige uno) y el idioma español comprimido. No se sube al repo
// (.gitignore); lo corren `npm run dev` y `npm run build` de la web.  Uso: node tools/copiar-ocr.mjs
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const web = new URL('../apps/web/', import.meta.url).pathname;
const req = createRequire(join(web, 'package.json'));
const destino = join(web, 'public/ocr');
mkdirSync(destino, { recursive: true });
const dir = (p) => dirname(req.resolve(`${p}/package.json`));
const archivos = [
  [join(dir('tesseract.js'), 'dist/worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((n) => [join(dir('tesseract.js-core'), `${n}.wasm.js`), `${n}.wasm.js`]),
  [join(dir('@tesseract.js-data/spa'), '4.0.0_best_int/spa.traineddata.gz'), 'spa.traineddata.gz'],
];
let n = 0;
for (const [de, a] of archivos) {
  const fin = join(destino, a);
  if (existsSync(fin) && statSync(fin).size === statSync(de).size) continue;
  copyFileSync(de, fin);
  n++;
}
console.log(`✓ motor OCR en apps/web/public/ocr (${n} copiados, ${archivos.length - n} ya estaban)`);
