#!/usr/bin/env node
// Copia hojas de estilo del CRM PHP TAL CUAL al kit, partidas en trozos de ≤280 líneas, cortando solo donde
// termina una regla de primer nivel (profundidad de llaves 0, fuera de comentarios y cadenas). Después
// comprueba que los trozos unidos sean idénticos byte a byte al original; si no, falla.
//
// Uso: node tools/copiar-css.mjs <repo-crm> <carpeta-destino> <prefijo-numérico> <ruta-css> [<ruta-css>…]
//   node tools/copiar-css.mjs ../carcopilator apps/web/src/kit/estilos/global 10 assets/css/core/reset.css …
// Escribe NN-nombre[-parteK].css y un index.css con los @import en el orden dado.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const MAX = 280;
const [repo, destino, prefijo, ...rutas] = process.argv.slice(2);
if (!repo || !destino || !prefijo || !rutas.length) {
  console.error('Uso: node tools/copiar-css.mjs <repo-crm> <destino> <prefijo> <css…>');
  process.exit(2);
}
mkdirSync(destino, { recursive: true });

/** Índices de línea (1-based) donde termina una regla de primer nivel. */
function cortesPosibles(texto) {
  const cortes = new Set();
  let prof = 0;
  let linea = 1;
  let enComentario = false;
  let comilla = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const sig = texto[i + 1];
    if (c === '\n') {
      if (prof === 0 && !enComentario && !comilla) cortes.add(linea);
      linea++;
      continue;
    }
    if (enComentario) {
      if (c === '*' && sig === '/') (enComentario = false), i++;
      continue;
    }
    if (comilla) {
      if (c === '\\') i++;
      else if (c === comilla) comilla = null;
      continue;
    }
    if (c === '/' && sig === '*') (enComentario = true), i++;
    else if (c === '"' || c === "'") comilla = c;
    else if (c === '{') prof++;
    else if (c === '}') prof = Math.max(0, prof - 1);
  }
  return cortes;
}

function partir(texto) {
  const lineas = texto.split('\n');
  const cortes = cortesPosibles(texto);
  const partes = [];
  let ini = 0;
  while (ini < lineas.length) {
    let fin = Math.min(lineas.length, ini + MAX);
    if (fin < lineas.length) {
      let k = fin;
      while (k > ini && !cortes.has(k)) k--;
      if (k === ini) throw new Error('Una sola regla ocupa más de 280 líneas; no se puede partir sin romperla');
      fin = k;
    }
    partes.push(lineas.slice(ini, fin));
    ini = fin;
  }
  return partes;
}

const imports = [];
rutas.forEach((ruta, n) => {
  const original = readFileSync(join(repo, ruta), 'utf8');
  const partes = partir(original);
  const base = `${String(Number(prefijo) + n).padStart(2, '0')}-${basename(ruta, '.css')}`;
  const archivos = partes.map((lineas, k) => {
    const nombre = partes.length > 1 ? `${base}-parte${k + 1}.css` : `${base}.css`;
    const cab = `/* Copia literal de ${ruta} (CRM PHP, repo carcopilator)${partes.length > 1 ? `, parte ${k + 1} de ${partes.length}` : ''}. No editar reglas aquí sin cambiar también el origen. */\n\n`;
    // Cada parte termina en salto de línea salvo la última, que conserva el final exacto del original
    const cuerpo = lineas.join('\n') + (k < partes.length - 1 ? '\n' : '');
    writeFileSync(join(destino, nombre), cab + cuerpo);
    imports.push(`@import './${nombre}';`);
    return { nombre, cuerpo };
  });
  const unido = archivos.map((a) => a.cuerpo).join('');
  if (unido !== original) throw new Error(`✗ ${ruta}: las partes unidas NO son idénticas al original`);
  console.log(`✓ ${ruta} → ${archivos.length} archivo(s), idéntico al original`);
});
writeFileSync(join(destino, 'index.css'), `/* Hojas copiadas del CRM, en el mismo orden que main.css. */\n${imports.join('\n')}\n`);
