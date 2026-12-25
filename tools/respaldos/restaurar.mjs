// Mete un respaldo en una base VACÍA y comprueba que quedó igual (res-1). Todo va en una transacción: si el sello del
// archivo no cuadra, falta una fila o una relación queda rota, la base destino queda como estaba.
import fs from 'node:fs';
import { recorrer } from './sobre.mjs';

const id = (s) => `"${s.replace(/"/g, '""')}"`;
const completo = (t) => t.split('.').map(id).join('.');
const PROPIOS = "n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg\\_%'";
const LOTE = 500, LOTE_BYTES = 8 * 1024 * 1024;

export async function restaurar({ db, ruta, privada, carpetaSql, avisar = () => undefined }) {
  const { rows: [hay] } = await db.query(`SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r', 'p') AND ${PROPIOS}`);
  if (hay.n) throw new Error(`La base destino ya tiene ${hay.n} tablas. Un respaldo solo se restaura en una base vacía.`);

  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL statement_timeout = 0; SET LOCAL idle_in_transaction_session_timeout = 0; SET LOCAL lock_timeout = 0; SET LOCAL TIME ZONE 'UTC'; SET LOCAL DateStyle = 'ISO, YMD'");
    let relaciones = [], tabla = null, insertar = '', lote = [], bytes = 0, enTabla = 0;
    const cuenta = {};
    const vaciar = async () => {
      if (!lote.length) return;
      const r = await db.query(insertar, [`[${lote.join(',')}]`]);
      if (r.rowCount !== lote.length) throw new Error(`En ${tabla} entraron ${r.rowCount} filas de ${lote.length}.`);
      enTabla += lote.length;
      lote = []; bytes = 0;
    };
    const cerrar = async () => { if (tabla) { await vaciar(); cuenta[tabla] = enTabla; } tabla = null; };

    const fin = await recorrer(ruta, privada, async (v, linea) => {
      if (!v) { lote.push(linea); bytes += linea.length; if (lote.length >= LOTE || bytes >= LOTE_BYTES) await vaciar(); return; }
      if (v.ecognia) {
        if (v.ecognia !== 1) throw new Error('Este respaldo es de una versión más nueva: usa la herramienta de esa versión.');
        avisar(`Respaldo del ${v.creado}, con ${v.migraciones.length} migraciones.`);
        relaciones = await preparar(db, carpetaSql, v.migraciones);
        return;
      }
      if (v.tabla) {
        await cerrar();
        tabla = v.tabla; enTabla = 0;
        await completar(db, v, avisar);
        const cols = v.columnas.map(([c]) => id(c)).join(', '), vals = v.columnas.map(([, tipo], i) => `(f->>${i})::${tipo}`).join(', ');
        insertar = `INSERT INTO ${completo(tabla)} (${cols}) OVERRIDING SYSTEM VALUE SELECT ${vals} FROM json_array_elements($1::json) WITH ORDINALITY AS x(f, n) ORDER BY n`;
        return;
      }
      if (v.secuencias) {
        await cerrar();
        for (const [s, n] of v.secuencias) {
          await db.query(`CREATE SEQUENCE IF NOT EXISTS ${completo(s)}`); // la de una tabla puesta a mano
          await db.query(n === null ? `ALTER SEQUENCE ${completo(s)} RESTART` : 'SELECT setval($1::regclass, $2::bigint)', n === null ? [] : [completo(s), n]);
        }
      }
    });

    avisar('Datos dentro. Comprobando relaciones y cantidades…');
    for (const t of await disparadores(db)) await db.query(`ALTER TABLE ${t} ENABLE TRIGGER USER`);
    for (const r of relaciones) await db.query(`ALTER TABLE ${r.t} ADD CONSTRAINT ${id(r.nombre)} ${r.def}`); // aquí PostgreSQL revisa cada relación
    for (const [t, n] of Object.entries(fin.porTabla)) {
      const { rows: [r] } = await db.query(`SELECT count(*)::int AS n FROM ${completo(t)}`);
      if (r.n !== n || cuenta[t] !== n) throw new Error(`${t}: el respaldo tiene ${n} filas y quedaron ${r.n}.`);
    }
    await db.query('COMMIT');
    return fin;
  } catch (e) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw e;
  }
}

/** Lo que la base real tenga fuera de las migraciones (una tabla o columna puesta a mano) se crea, para no perder sus datos. */
async function completar(db, { tabla, columnas }, avisar) {
  const { rows } = await db.query('SELECT attname::text AS c FROM pg_attribute WHERE attrelid = to_regclass($1) AND attnum > 0 AND NOT attisdropped', [completo(tabla)]);
  if (!rows.length) {
    avisar(`Aviso: ${tabla} no está en las migraciones; se crea con sus columnas, sin índices.`);
    await db.query(`CREATE SCHEMA IF NOT EXISTS ${id(tabla.split('.')[0])}`);
    await db.query(`CREATE TABLE ${completo(tabla)} (${columnas.map(([c, tipo]) => `${id(c)} ${tipo}`).join(', ')})`);
    return;
  }
  for (const [c, tipo] of columnas.filter(([x]) => !rows.some((r) => r.c === x))) {
    avisar(`Aviso: la columna ${tabla}.${c} no está en las migraciones; se crea.`);
    await db.query(`ALTER TABLE ${completo(tabla)} ADD COLUMN ${id(c)} ${tipo}`);
  }
}

const disparadores = async (db) => (await db.query(`SELECT DISTINCT t.tgrelid::regclass::text AS t FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace WHERE NOT t.tgisinternal AND ${PROPIOS}`)).rows.map((r) => r.t);

/** Arma la estructura con las mismas migraciones del respaldo y la deja sin filas, relaciones ni disparadores. */
async function preparar(db, carpeta, versiones) {
  const archivos = fs.readdirSync(carpeta).filter((f) => /^\d{3}-.*\.sql$/.test(f)).sort();
  const faltan = versiones.filter((v) => !archivos.some((f) => f.startsWith(`${v}-`)));
  if (faltan.length) throw new Error(`Faltan en sql/pg las migraciones ${faltan.join(', ')}: usa el código de la fecha del respaldo.`);
  for (const f of archivos.filter((x) => versiones.includes(x.slice(0, 3)))) {
    // La base está vacía y todo va en una transacción: los índices no necesitan (ni admiten) CONCURRENTLY
    await db.query(fs.readFileSync(`${carpeta}/${f}`, 'utf8').replace(/\bINDEX CONCURRENTLY\b/gi, 'INDEX')).catch((e) => { throw new Error(`Migración ${f}: ${e.message}`); });
  }

  // Esta la crea la API al arrancar (modulos/basedatos/esquema.ts), no una migración
  await db.query('CREATE TABLE IF NOT EXISTS sistema.migraciones (version text PRIMARY KEY, nombre text NOT NULL, sha text NOT NULL, aplicada_en timestamptz NOT NULL DEFAULT now())');

  // Las relaciones y las reglas NOT VALID (toleran filas viejas que no las cumplen) se ponen otra vez al final
  const { rows: rel } = await db.query(`SELECT k.conrelid::regclass::text AS t, k.conname AS nombre, pg_get_constraintdef(k.oid) AS def
    FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE (k.contype = 'f' OR (k.contype = 'c' AND NOT k.convalidated)) AND ${PROPIOS}`);
  for (const r of rel) await db.query(`ALTER TABLE ${r.t} DROP CONSTRAINT ${id(r.nombre)}`);
  for (const t of await disparadores(db)) await db.query(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
  // Las migraciones siembran catálogos: fuera, los verdaderos vienen en el respaldo
  const { rows: tablas } = await db.query(`SELECT c.oid::regclass::text AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND ${PROPIOS}`);
  await db.query(`TRUNCATE ${tablas.map((x) => x.t).join(', ')}`);
  return rel;
}
