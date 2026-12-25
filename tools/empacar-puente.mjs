#!/usr/bin/env node
// pacs-d4 (Carlos 23-dic-2026): empaca tools/puente-pacs en apps/web/public/descargas/puente-pacs.zip para el botón
// «Descargar el instalador» de la guía (PACS › Guía del puente). Sin .env ni nada de la clínica: solo el código del
// puente. instalar.sh va con permiso de ejecución para la Mac. No se sube al repo (.gitignore); lo corre el build de la web.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';

const raiz = new URL('../', import.meta.url).pathname;
const origen = join(raiz, 'tools/puente-pacs');
const destino = join(raiz, 'apps/web/public/descargas');
const FUERA = new Set(['.env', 'node_modules']);
const fecha = new Date('2026-12-23T12:00:00Z'); // fija: el zip sale igual si el código no cambia
const archivos = {};
for (const n of readdirSync(origen).sort()) {
  if (FUERA.has(n) || n.startsWith('.')) continue;
  const modo = n.endsWith('.sh') ? 0o100755 : 0o100644;
  archivos[`puente-pacs/${n}`] = [readFileSync(join(origen, n)), { mtime: fecha, os: 3, attrs: modo << 16 }];
}
mkdirSync(destino, { recursive: true });
writeFileSync(join(destino, 'puente-pacs.zip'), zipSync(archivos, { level: 9 }));
console.log(`✓ instalador del puente en apps/web/public/descargas/puente-pacs.zip (${Object.keys(archivos).length} archivos)`);
