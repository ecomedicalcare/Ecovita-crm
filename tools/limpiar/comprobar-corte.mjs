#!/usr/bin/env node
// Comprobación del corte del 30-dic (docs/guia-corte-30dic.md). SOLO LEE: no cambia nada.
//   node tools/limpiar/comprobar-corte.mjs            (conexión con las PG* de siempre o DATABASE_URL)
// Dice en qué base está, cuántos pacientes y seguros quedan y si alguna tabla que debía vaciarse todavía tiene filas.
// Sale con error si algo no cuadra, para no cambiar el .env a una base mal vaciada.
import pg from 'pg';
import { BORRA } from './tablas.mjs';

const q = (t) => t.split('.').map((x) => `"${x.replace(/"/g, '""')}"`).join('.');
const db = new pg.Client(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {});
await db.connect();
const uno = async (sql) => (await db.query(sql)).rows[0];
const base = (await uno('SELECT current_database() AS d')).d;
const existe = async (t) => (await uno(`SELECT to_regclass('${q(t).replace(/'/g, "''")}') IS NOT NULL AS e`)).e;
const contar = async (t) => Number((await uno(`SELECT count(*)::bigint AS n FROM ${q(t)}`)).n);

const fallas = [];
console.log(`Base: ${base}`);
if (/_ecotest$/i.test(base)) fallas.push('Esta es la base de respaldo (…_ecotest), no la copia vaciada.');

const pacientes = await contar('clinico.pacientes');
const seguros = await contar('clinico.paciente_seguros');
console.log(`Pacientes: ${pacientes} · Seguros de pacientes: ${seguros}`);
if (pacientes === 0) fallas.push('No quedó ningún paciente: algo salió mal (la ficha de los pacientes se queda).');

const conFilas = [];
for (const [esq, tablas] of Object.entries(BORRA)) {
  for (const t of tablas.map((x) => `${esq}.${x}`)) {
    if (!(await existe(t))) continue;
    const n = await contar(t);
    if (t === 'sistema.auditoria' ? n > 1 : n > 0) conFilas.push(`${t}: ${n}`);
  }
}
if (conFilas.length) fallas.push(`Tablas que debían quedar vacías y tienen filas:\n    ${conFilas.join('\n    ')}`);
else console.log('Tablas que se vacían: todas en 0 ✓');

const marca = await uno("SELECT count(*)::int AS n, max(creado_en)::text AS cuando FROM sistema.auditoria WHERE accion = 'arranque_limpio'");
if (marca.n !== 1) fallas.push('Falta el registro «arranque_limpio» en la bitácora: el vaciado no terminó.');
else console.log(`Registro del vaciado en la bitácora ✓${marca.cuando ? ` (${marca.cuando})` : ''}`);

await db.end();
if (fallas.length) { console.error(`\n✗ NO cambies el .env todavía:\n  - ${fallas.join('\n  - ')}`); process.exit(1); }
console.log('\n✓ La copia está lista: ya puedes cambiar PGDATABASE, PGUSER y PGPASSWORD en el .env.production.');
