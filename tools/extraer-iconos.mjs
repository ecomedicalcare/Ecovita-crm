#!/usr/bin/env node
// Copia el diccionario de íconos del CRM PHP (assets/js/crm-modern.js › ICONOS y ALIAS) a
// apps/web/src/kit/iconos/diccionario.json, sin cambios. Volver a correrlo si el CRM agrega íconos.
// Uso: node tools/extraer-iconos.mjs ../carcopilator
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repoCrm = process.argv[2] ?? '../carcopilator';
const src = readFileSync(join(repoCrm, 'assets/js/crm-modern.js'), 'utf8');
const linea = (prefijo) => {
  const l = src.split('\n').find((x) => x.trimStart().startsWith(prefijo));
  if (!l) throw new Error(`No se encontró «${prefijo}» en crm-modern.js`);
  return l.slice(l.indexOf('=') + 1).trim().replace(/;$/, '');
};
const iconos = JSON.parse(linea('var ICONOS'));
// ALIAS usa comillas simples (objeto JS): se convierte a JSON
const alias = JSON.parse(linea('var ALIAS').replace(/'/g, '"'));
const destino = new URL('../apps/web/src/kit/iconos/diccionario.json', import.meta.url);
writeFileSync(destino, JSON.stringify({ iconos, alias }) + '\n');
console.log(`✓ ${Object.keys(iconos).length} íconos y ${Object.keys(alias).length} alias copiados`);
