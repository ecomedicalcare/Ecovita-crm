import type { PoolClient } from 'pg';
import { sel, uno } from '@/lib/pg';

/**
 * Exporta TODAS las tablas de la base como texto, una línea por fila, sin cargar nada entero en memoria. Se hace dentro
 * de Ecognia porque el servidor no tiene pg_dump. Líneas:
 *   {"ecognia":1,…}                 cabecera: migraciones aplicadas y versión de PostgreSQL
 *   {"tabla":"esquema.x","columnas":[["id","bigint"],…]}   y debajo sus filas: ["1","texto",null,…]
 *   {"secuencias":[["esquema.x_id_seq",12],…]}
 *   {"fin":true,"tablas":N,"filas":N,"porTabla":{…}}   si falta, el archivo se cortó
 * Los valores van en el texto de PostgreSQL (hora UTC, fecha ISO) y al restaurar se convierten al mismo tipo.
 */

/** Tablas que se vuelven a bajar solas: va su estructura (en las migraciones), no sus filas. */
export const SIN_FILAS = ['finanzas.padron_rnc']; // padrón público de la DGII, cientos de miles de filas

const LOTE = 200;
const id = (s: string) => `"${s.replace(/"/g, '""')}"`;
export interface Totales { tablas: number; filas: number }

interface Tabla { esquema: string; nombre: string; columnas: [string, string][] }
const TABLAS = `
  SELECT n.nspname AS esquema, c.relname AS nombre,
         json_agg(json_build_array(a.attname, format_type(a.atttypid, a.atttypmod)) ORDER BY a.attnum) AS columnas
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = ''
   WHERE c.relkind = 'r' AND n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg\\_%'
   GROUP BY 1, 2 ORDER BY 1, 2`;

/** `c` es una conexión propia; abre una foto fija de la base (REPEATABLE READ, solo lectura) y la cierra al terminar. */
export async function* exportar(c: PoolClient, totales: Totales, latido: () => void): AsyncGenerator<string> {
  await c.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    // Solo dentro de esta transacción: el rol corta a los 2 minutos y una tabla grande puede tardar más
    await c.query("SET LOCAL statement_timeout = 0; SET LOCAL idle_in_transaction_session_timeout = 0; SET LOCAL TIME ZONE 'UTC'; SET LOCAL DateStyle = 'ISO, YMD'; SET LOCAL IntervalStyle = 'postgres'");
    const tablas = await sel<Tabla & Record<string, unknown>>(TABLAS, {}, c);
    const migraciones = (await sel<{ version: string }>('SELECT version FROM sistema.migraciones ORDER BY version', {}, c)).map((m) => m.version);
    const v = await uno<{ v: string }>("SELECT current_setting('server_version') AS v", {}, c);
    yield `${JSON.stringify({ ecognia: 1, creado: new Date().toISOString(), postgres: v?.v, migraciones, sinFilas: SIN_FILAS })}\n`;

    const porTabla: Record<string, number> = {};
    for (const t of tablas) {
      const nombre = `${t.esquema}.${t.nombre}`;
      yield `${JSON.stringify({ tabla: nombre, columnas: t.columnas })}\n`;
      let n = 0;
      if (!SIN_FILAS.includes(nombre)) {
        const lista = t.columnas.map(([col]) => `${id(col)}::text`).join(', ');
        await c.query(`DECLARE resp NO SCROLL CURSOR FOR SELECT to_json(ARRAY[${lista}])::text AS f FROM ONLY ${id(t.esquema)}.${id(t.nombre)}`);
        for (;;) {
          const { rows } = await c.query<{ f: string }>(`FETCH ${LOTE} FROM resp`);
          if (rows.length) yield `${rows.map((r) => r.f).join('\n')}\n`;
          n += rows.length;
          latido();
          if (rows.length < LOTE) break;
        }
        await c.query('CLOSE resp');
      }
      porTabla[nombre] = n;
      totales.tablas++;
      totales.filas += n;
    }

    const sec = await sel<{ s: string; v: string | null }>(
      `SELECT schemaname || '.' || sequencename AS s, last_value::text AS v FROM pg_sequences
        WHERE schemaname <> 'information_schema' AND schemaname NOT LIKE 'pg\\_%' ORDER BY 1`, {}, c);
    yield `${JSON.stringify({ secuencias: sec.map((x) => [x.s, x.v]) })}\n`;
    yield `${JSON.stringify({ fin: true, ...totales, porTabla })}\n`;
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  }
}
