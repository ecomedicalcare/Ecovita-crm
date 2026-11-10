#!/usr/bin/env node
// Extrae el catálogo de módulos y la estructura del menú lateral del CRM PHP EJECUTANDO includes/crm-shell.php:
// crmModulos() y crmSidebarSecciones() → packages/shared/src/menu.generado.ts. Requiere php.
// Uso: node tools/extraer-menu.mjs ../carcopilator
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const repoCrm = resolve(process.argv[2] ?? '../carcopilator');
const php = `define("CONFIG_LOADED", 1); function getDBConnection() { return null; }
require ${JSON.stringify(`${repoCrm}/includes/crm-shell.php`)};
echo json_encode(["modulos" => crmModulos(), "secciones" => crmSidebarSecciones()], JSON_UNESCAPED_UNICODE);`;
const { modulos, secciones } = JSON.parse(execFileSync('php', ['-r', php], { encoding: 'utf8' }));

// Comprobación: toda clave usada en el menú existe en el catálogo
const claves = new Set(modulos.map((m) => m.k));
const usadas = secciones.flatMap((s) => s.items.flatMap((i) => (typeof i === 'string' ? [i] : i.items)));
const faltan = usadas.filter((k) => !claves.has(k));
if (faltan.length) throw new Error(`El menú usa módulos que no están en el catálogo: ${faltan.join(', ')}`);

writeFileSync(
  new URL('../packages/shared/src/menu.generado.ts', import.meta.url),
  `/* Generado por tools/extraer-menu.mjs desde includes/crm-shell.php del CRM PHP. No editar a mano. */\n` +
    `/** Catálogo de módulos (crmModulos): k clave · l etiqueta · i ícono · u url · g grupo · p permiso(s) · kw palabras de búsqueda ·\n` +
    ` *  act alias de página · ls etiqueta en submenú · soon próximamente · fase f1–f4. */\n` +
    `export const MODULOS_CRM = ${JSON.stringify(modulos)} as const;\n` +
    `/** Estructura del menú lateral (crmSidebarSecciones): título, ocultar sin permiso, claves o submenús. */\n` +
    `export const SECCIONES_MENU = ${JSON.stringify(secciones)} as const;\n`,
);
console.log(`✓ ${modulos.length} módulos y ${secciones.length} secciones del menú`);
