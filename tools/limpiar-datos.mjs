#!/usr/bin/env node
// lim-2 · Arranque limpio de Ecognia (Carlos, 9-dic-2026; docs/plan-ecognia-limpio.md y docs/modulos/limpio.md §4).
// Deja solo la ficha de los pacientes, su seguro y lo hecho en Ecognia (tools/limpiar/tablas.mjs); borra lo demás y los
// archivos clínicos de la carpeta privada.
//
//   node tools/limpiar-datos.mjs                      → solo muestra el plan (cuántas filas se borran y se quedan). No cambia nada.
//   node tools/limpiar-datos.mjs --ejecutar --respaldo RUTA --confirmo "VACIAR <base>"
//
// Para ejecutar exige: el respaldo de Carlos (un archivo que exista y no esté vacío, hecho en las últimas 24 h), la frase
// exacta con el nombre de la base y que ninguna tabla quede sin clasificar. Todo va en UNA transacción: si algo falla, no
// cambia nada. Conexión: las variables PG* de siempre (PGHOST, PGDATABASE, PGUSER, PGPASSWORD) o DATABASE_URL.
// En producción solo se corre con la confirmación escrita de Carlos (CLAUDE.md).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { BORRA, CARPETAS_BORRA, DUDOSAS, QUEDA, REINICIAR } from './limpiar/tablas.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const ejecutar = process.argv.includes('--ejecutar');
const plano = (o) => Object.entries(o).flatMap(([e, ts]) => ts.map((t) => `${e}.${t}`));
const q = (t) => t.split('.').map((x) => `"${x.replace(/"/g, '""')}"`).join('.');
const fallar = (m) => { console.error(`\n✗ ${m}`); process.exit(1); };

const db = new pg.Client(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {});
await db.connect();
const base = (await db.query('SELECT current_database() AS d')).rows[0].d;
// Corte del 30-dic (docs/guia-corte-30dic.md): se vacía la COPIA (…_ecognia); la base de prueba original (…_ecotest)
// queda intacta como respaldo para volver atrás, así que el vaciado se niega a correr sobre ella.
const RESPALDO_DEL_CORTE = /_ecotest$/i;

// 1. Cada tabla de la base, clasificada una sola vez
const enBase = (await db.query(`SELECT table_schema || '.' || table_name AS t FROM information_schema.tables
  WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema') ORDER BY 1`)).rows.map((r) => r.t);
const queda = new Set(plano(QUEDA)), borra = new Set(plano(BORRA));
const doble = [...queda].filter((t) => borra.has(t));
if (doble.length) fallar(`Clasificadas dos veces: ${doble.join(', ')}`);
const sinClase = enBase.filter((t) => !queda.has(t) && !borra.has(t));
if (sinClase.length) fallar(`Tablas sin clasificar (agrégalas a tools/limpiar/tablas.mjs): ${sinClase.join(', ')}`);
const borrar = enBase.filter((t) => borra.has(t)), quedar = enBase.filter((t) => queda.has(t));

// 2. Llaves foráneas de lo que se queda hacia lo que se borra: cada una tiene que estar cubierta en REINICIAR
const fks = (await db.query(`SELECT c.conname AS nombre, pg_get_constraintdef(c.oid) AS def, cn.nspname || '.' || cl.relname AS desde, rn.nspname || '.' || rl.relname AS hacia,
    (SELECT string_agg(a.attname, ',') FROM unnest(c.conkey) k JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k) AS cols
  FROM pg_constraint c JOIN pg_class cl ON cl.oid = c.conrelid JOIN pg_namespace cn ON cn.oid = cl.relnamespace
  JOIN pg_class rl ON rl.oid = c.confrelid JOIN pg_namespace rn ON rn.oid = rl.relnamespace WHERE c.contype = 'f'`)).rows;
const sueltas = fks.filter((f) => queda.has(f.desde) && borra.has(f.hacia))
  .filter((f) => !REINICIAR.some(([t, set]) => t === f.desde && f.cols.split(',').every((c) => new RegExp(`\\b${c}\\s*=\\s*NULL\\b`).test(set))));
if (sueltas.length) fallar(`Tablas que se quedan apuntan a otras que se borran (agrega la columna a REINICIAR):\n  ${sueltas.map((f) => `${f.desde}(${f.cols}) → ${f.hacia}`).join('\n  ')}`);

// 3. El plan
const contar = async (t) => Number((await db.query(`SELECT count(*)::bigint AS n FROM ${q(t)}`)).rows[0].n);
const nb = await Promise.all(borrar.map(async (t) => [t, await contar(t)]));
const nq = await Promise.all(quedar.map(async (t) => [t, await contar(t)]));
const carpeta = path.resolve(process.env.ARCHIVOS_DIR || path.join(process.cwd(), 'apps/api/archivos-privados'));
const carpetas = CARPETAS_BORRA.map((c) => path.join(carpeta, c)).filter((c) => fs.existsSync(c));
console.log(`Base: ${base}\n\nSE BORRAN ${borrar.length} tablas (${nb.reduce((s, [, n]) => s + n, 0)} filas):`);
for (const [t, n] of nb.filter(([, n]) => n)) console.log(`  - ${t}: ${n}`);
console.log(`\nSE QUEDAN ${quedar.length} tablas:`);
for (const [t, n] of nq.filter(([, n]) => n)) console.log(`  + ${t}: ${n}`);
console.log('\nSE REINICIAN:'); for (const [t, set, por] of REINICIAR) console.log(`  · ${t}: ${set} (${por})`);
console.log(`\nARCHIVOS (${carpeta}): ${carpetas.length ? carpetas.map((c) => path.basename(c)).join(', ') : 'ninguna carpeta que borrar'}`);
console.log('\nPOR CONFIRMAR CON CARLOS:'); for (const [t, d] of Object.entries(DUDOSAS)) console.log(`  ? ${t}: ${d}`);

if (RESPALDO_DEL_CORTE.test(base)) console.log(`\n⚠ OJO: «${base}» es la base de respaldo del corte. El vaciado se va a negar a correr aquí.`);
if (!ejecutar) { console.log(RESPALDO_DEL_CORTE.test(base) ? '\nSolo el plan: no se cambió nada.' : '\nSolo el plan: no se cambió nada. Para ejecutar: --ejecutar --respaldo RUTA --confirmo "VACIAR ' + base + '"'); await db.end(); process.exit(0); }

// 4. Las llaves para ejecutar
if (RESPALDO_DEL_CORTE.test(base)) fallar(`«${base}» es la base de respaldo del corte: no se vacía. Apunta PGDATABASE a la copia (…_ecognia).`);
const respaldo = arg('--respaldo');
if (!respaldo || !fs.existsSync(respaldo) || fs.statSync(respaldo).size === 0) fallar('Falta el respaldo: --respaldo con la ruta del archivo de respaldo de la base (no vacío).');
if (Date.now() - fs.statSync(respaldo).mtimeMs > 24 * 3600_000) fallar('El respaldo tiene más de 24 horas: haz uno nuevo antes de vaciar.');
if (arg('--confirmo') !== `VACIAR ${base}`) fallar(`Falta la confirmación: --confirmo "VACIAR ${base}"`);

// 5. Una sola transacción: reiniciar, borrar (sin CASCADE: nada que se queda puede caer) y dejar constancia
try {
  await db.query('BEGIN');
  await db.query("SET LOCAL statement_timeout = '30min'");
  for (const [t, set] of REINICIAR) await db.query(`UPDATE ${q(t)} SET ${set}`);
  // PostgreSQL no vacía una tabla a la que apunta otra que se queda (aunque la columna ya esté en NULL): esas llaves se
  // quitan, se vacía y se vuelven a crear tal cual, dentro de la misma transacción
  const puente = fks.filter((f) => queda.has(f.desde) && borra.has(f.hacia));
  for (const f of puente) await db.query(`ALTER TABLE ${q(f.desde)} DROP CONSTRAINT "${f.nombre}"`);
  // La bitácora solo crece (migración 182): su candado se abre para este vaciado y se vuelve a cerrar en la misma transacción
  for (const t of ['auditoria', 'auditoria_sellos']) await db.query(`ALTER TABLE sistema.${t} DISABLE TRIGGER USER`);
  await db.query(`TRUNCATE ${borrar.map(q).join(', ')} RESTART IDENTITY`);
  for (const t of ['auditoria', 'auditoria_sellos']) await db.query(`ALTER TABLE sistema.${t} ENABLE TRIGGER USER`);
  for (const f of puente) await db.query(`ALTER TABLE ${q(f.desde)} ADD CONSTRAINT "${f.nombre}" ${f.def}`);
  await db.query(`INSERT INTO sistema.auditoria (accion, modulo, descripcion) VALUES ('arranque_limpio', 'sistema', $1)`,
    [`Arranque limpio (lim-2): ${borrar.length} tablas vaciadas; quedan pacientes, seguros, configuración y catálogos. Respaldo: ${path.basename(respaldo)}`]);
  await db.query('COMMIT');
} catch (e) { await db.query('ROLLBACK').catch(() => {}); fallar(`No se cambió nada: ${e.message}`); }
await db.end();

// 6. Archivos clínicos, después de confirmar la base
for (const c of carpetas) fs.rmSync(c, { recursive: true, force: true });
console.log(`\n✓ Listo: ${borrar.length} tablas vaciadas y ${carpetas.length} carpetas de archivos borradas.`);
