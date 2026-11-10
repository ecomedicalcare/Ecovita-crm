#!/usr/bin/env node
// Regla del proyecto: ningún archivo de código pasa de 300 líneas.
// Si un archivo crece más, se divide (componentes, hooks, servicios, una configuración por archivo…).
// Uso: node tools/limite-lineas.mjs   (sale con código 1 si algún archivo se pasa)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const LIMITE = 300;
const RAICES = ['apps/web/src', 'apps/api/src', 'packages/shared/src', 'tools'];
const EXTENSIONES = /\.(ts|tsx|js|mjs|cjs|css)$/;
// Excepciones justificadas (archivos generados). Agregar aquí solo con motivo en el PR.
const EXCEPCIONES = new Set([]);

const raiz = new URL('..', import.meta.url).pathname;
const pasados = [];

function recorrer(dir) {
  let entradas;
  try {
    entradas = readdirSync(dir);
  } catch {
    return;
  }
  for (const nombre of entradas) {
    if (nombre === 'node_modules' || nombre.startsWith('.')) continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else if (EXTENSIONES.test(nombre)) {
      const rel = relative(raiz, ruta);
      const lineas = readFileSync(ruta, 'utf8').split('\n').length;
      if (lineas > LIMITE && !EXCEPCIONES.has(rel)) pasados.push({ rel, lineas });
    }
  }
}

for (const r of RAICES) recorrer(join(raiz, r));

if (pasados.length) {
  console.error(`✗ Archivos con más de ${LIMITE} líneas (divídelos):`);
  for (const { rel, lineas } of pasados.sort((a, b) => b.lineas - a.lineas)) console.error(`  ${lineas}  ${rel}`);
  process.exit(1);
}
console.log(`✓ Todos los archivos tienen ${LIMITE} líneas o menos`);
