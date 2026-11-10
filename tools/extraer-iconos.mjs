#!/usr/bin/env node
// Copia del CRM PHP (assets/js/crm-modern.js), sin cambios:
//   · ICONOS, ALIAS y EMOJIS → apps/web/src/kit/iconos/diccionario.json
//   · ILUSTRACIONES (estados vacíos en 3D) → apps/web/src/kit/iconos/ilustraciones.generado.ts
// Volver a correrlo si el CRM agrega íconos o ilustraciones.  Uso: node tools/extraer-iconos.mjs ../carcopilator
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repoCrm = process.argv[2] ?? '../carcopilator';
const src = readFileSync(join(repoCrm, 'assets/js/crm-modern.js'), 'utf8');
const lineas = src.split('\n');

const valorDe = (prefijo) => {
  const l = lineas.find((x) => x.trimStart().startsWith(prefijo));
  if (!l) throw new Error(`No se encontró «${prefijo}» en crm-modern.js`);
  return l.slice(l.indexOf('=') + 1).trim().replace(/;$/, '');
};
const iconos = JSON.parse(valorDe('var ICONOS'));
const alias = JSON.parse(valorDe('var ALIAS').replace(/'/g, '"'));   // objeto JS con comillas simples
const emojis = JSON.parse(valorDe('var EMOJIS'));

const dir = new URL('../apps/web/src/kit/iconos/', import.meta.url);
writeFileSync(new URL('diccionario.json', dir), JSON.stringify({ iconos, alias, emojis }) + '\n');

// ILUSTRACIONES: desde «var ILUSTRACIONES = {» hasta el «};» que cierra el objeto (antes de «function ilustracion»)
const ini = lineas.findIndex((l) => l.trimStart().startsWith('var ILUSTRACIONES = {'));
const fun = lineas.findIndex((l) => l.trimStart().startsWith('function ilustracion('));
let fin = fun - 1;
while (fin > ini && lineas[fin].trim() !== '};') fin--;
if (ini < 0 || fin <= ini) throw new Error('No se pudo ubicar ILUSTRACIONES en crm-modern.js');
const cuerpo = lineas.slice(ini + 1, fin).join('\n');
writeFileSync(
  new URL('ilustraciones.generado.ts', dir),
  `/* Generado por tools/extraer-iconos.mjs: copia literal de crm-modern.js › ILUSTRACIONES (CRM PHP). No editar a mano. */\n` +
    `/* eslint-disable */\n` +
    `export const ILUSTRACIONES: Record<string, { etiqueta: string; svg: (u: number) => string }> = {\n${cuerpo}\n};\n`,
);
console.log(`✓ ${Object.keys(iconos).length} íconos, ${Object.keys(alias).length} alias, ${Object.keys(emojis).length} emojis y ilustraciones copiados`);
