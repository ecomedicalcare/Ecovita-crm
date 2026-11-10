#!/usr/bin/env node
// Extrae el catálogo de permisos del CRM PHP EJECUTANDO su propio código (includes/permisos_catalogo.php):
// perm_catalogo(), perm_alias(), perm_herencia() y perm_grupos() → packages/shared/src/permisos.generado.ts
// Requiere php en la máquina. Volver a correrlo cuando el CRM agregue permisos.
// Uso: node tools/extraer-permisos.mjs ../carcopilator
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const repoCrm = resolve(process.argv[2] ?? '../carcopilator');
const php = `define("CONFIG_LOADED", 1); function getDBConnection() { return null; }
require ${JSON.stringify(`${repoCrm}/includes/permisos_catalogo.php`)};
echo json_encode([
  "catalogo" => perm_catalogo(), "alias" => perm_alias(),
  "herencia" => function_exists("perm_herencia") ? perm_herencia() : [],
  "grupos" => function_exists("perm_grupos") ? perm_grupos() : [],
], JSON_UNESCAPED_UNICODE);`;
const datos = JSON.parse(execFileSync('php', ['-r', php], { encoding: 'utf8' }));

const claves = Object.values(datos.catalogo).flatMap((m) => Object.keys(m[3]));
if (new Set(claves).size !== claves.length) throw new Error('Hay permisos repetidos en el catálogo del CRM');

const destino = new URL('../packages/shared/src/permisos.generado.ts', import.meta.url);
writeFileSync(
  destino,
  `/* Generado por tools/extraer-permisos.mjs desde includes/permisos_catalogo.php del CRM PHP. No editar a mano. */\n` +
    `/** módulo → [etiqueta, ícono, color, { permiso: [etiqueta, descripción, requiere] }] */\n` +
    `export const CATALOGO_PERMISOS = ${JSON.stringify(datos.catalogo)} as const;\n` +
    `/** Nombres viejos que alguna pantalla todavía usa → permiso real (perm_alias). */\n` +
    `export const ALIAS_PERMISOS: Record<string, string> = ${JSON.stringify(datos.alias)};\n` +
    `/** Permiso nuevo → permiso viejo del que hereda su valor si su columna aún no existe (perm_herencia). */\n` +
    `export const HERENCIA_PERMISOS: Record<string, string> = ${JSON.stringify(datos.herencia)};\n` +
    `/** Áreas del catálogo, en orden (perm_grupos). */\n` +
    `export const GRUPOS_PERMISOS = ${JSON.stringify(datos.grupos)} as const;\n` +
    `export const PERMISOS = ${JSON.stringify(claves)} as const;\n`,
);
console.log(`✓ ${claves.length} permisos, ${Object.keys(datos.alias).length} alias, ${Object.keys(datos.herencia).length} herencias`);
