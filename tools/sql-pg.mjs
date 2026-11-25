#!/usr/bin/env node
// Empaqueta las migraciones de sql/pg/NNN-*.sql en apps/api/src/modulos/migracion/sql.generado.ts para que viajen
// dentro de la API (el servidor no tiene la carpeta sql/). Correr después de cambiar un .sql:  node tools/sql-pg.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../sql/pg/', import.meta.url);
const archivos = readdirSync(dir).filter((f) => /^\d{3}-[a-z0-9-]+\.sql$/.test(f)).sort();
const lista = archivos.map((f) => {
  const sql = readFileSync(new URL(f, dir), 'utf8');
  return { version: f.slice(0, 3), nombre: f.replace(/\.sql$/, ''), sha: createHash('sha256').update(sql).digest('hex').slice(0, 16), sql };
});
writeFileSync(
  new URL('../apps/api/src/modulos/migracion/sql.generado.ts', import.meta.url),
  `/* Generado por tools/sql-pg.mjs desde sql/pg/. No editar a mano. */\nexport interface MigracionSql { version: string; nombre: string; sha: string; sql: string }\n` +
    `export const MIGRACIONES: MigracionSql[] = [\n${lista.map((m) => `  ${JSON.stringify(m)}`).join(',\n')},\n];\n`,
);
console.log(`✓ ${lista.length} migraciones`);
