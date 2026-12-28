import { Pool, types, type PoolClient, type QueryResultRow } from 'pg';
import { readFileSync } from 'node:fs';
import { env } from './env';
import { anotarConsulta } from './medicion';

/**
 * Conexión a PostgreSQL (docs/postgres/plan.md). El servidor de SmarterASP está detrás de PgBouncer (puerto 6432):
 * se usan solo consultas con parámetros $1… sin nombre (protocolo extendido sin sentencias preparadas con nombre) y
 * nada de estado de sesión salvo la zona horaria (PgBouncer la recuerda); lo que deba ir junto va en `tx`.
 */
declare global {
  // Reutiliza el pool entre recargas de `next dev`.
  var __pgPool: Pool | undefined;
}

// bigint (id, COUNT) como número; date como texto 'AAAA-MM-DD' (si no, JS lo corre de día por la zona horaria)
types.setTypeParser(20, (v) => Number.parseInt(v, 10));
types.setTypeParser(1082, (v) => v);

export const pgConfigurado = () => !!(env().PGHOST && env().PGDATABASE && env().PGUSER);

export function pg(): Pool {
  if (!globalThis.__pgPool) {
    const e = env();
    const pool = new Pool({
      host: e.PGHOST, port: e.PGPORT, database: e.PGDATABASE, user: e.PGUSER, password: e.PGPASSWORD,
      // Con PGSSL_CA se comprueba el certificado del servidor (evita que alguien en medio se haga pasar por la base)
      ssl: e.PGSSL ? (e.PGSSL_CA ? { ca: readFileSync(e.PGSSL_CA, 'utf8'), rejectUnauthorized: true } : { rejectUnauthorized: false }) : undefined,
      max: e.PG_POOL_MAX, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, query_timeout: e.PG_QUERY_TIMEOUT_MS, application_name: 'ecognia',
    });
    // Hora de Santo Domingo para now()::date, to_char… (sin horario de verano, igual que el CRM)
    pool.on('connect', (c) => {
      c.query("SET TIME ZONE 'America/Santo_Domingo'").catch(() => undefined);
    });
    globalThis.__pgPool = pool;
  }
  return globalThis.__pgPool;
}

/** cap-1: toda consulta pasa por aquí y suma su tiempo a la petición (Server-Timing, lib/medicion.ts). */
async function medida<T extends QueryResultRow>(c: Cliente, texto: string, valores: unknown[]) {
  const t = performance.now();
  try { return await c.query<T>(texto, valores); } finally { anotarConsulta(performance.now() - t); }
}

export async function q<T extends QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await medida<T>(pg(), sql, params)).rows;
}

/** Transacción: todo o nada, en una sola conexión. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pg().connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

/**
 * Parámetros con nombre (`:uid`) → $1…, como las consultas de la API; un nombre repetido usa el mismo $n. Solo se
 * reemplazan los nombres que vienen en `r`, así `::tipo` (conversión de PostgreSQL) no se toca.
 */
export type Params = Record<string, unknown>;
/** seg-eco · PostgreSQL no admite el carácter nulo en un texto: con él la consulta falla. No se ve ni significa nada, así que se quita. */
const sinNulos = (v: unknown): unknown => (typeof v === 'string' ? (v.includes('\0') ? v.replaceAll('\0', '') : v) : Array.isArray(v) ? v.map(sinNulos) : v);
export function nombrados(sql: string, r: Params = {}): [string, unknown[]] {
  const orden: string[] = [];
  // `IN (:lista)` con un arreglo → `= ANY(:lista)` (y NOT IN → `<> ALL`), como expandía Sequelize
  const conListas = sql.replace(/\b(NOT\s+)?IN\s*\(\s*:([a-zA-Z_]\w*)\s*\)/gi, (m, no: string | undefined, n: string) =>
    Array.isArray(r[n]) ? (no ? `<> ALL(:${n})` : `= ANY(:${n})`) : m);
  const texto = conListas.replace(/(?<![:\w]):([a-zA-Z_]\w*)/g, (m, n: string) => {
    if (!(n in r)) return m;
    let i = orden.indexOf(n);
    if (i < 0) i = orden.push(n) - 1;
    return `$${i + 1}`;
  });
  return [texto, orden.map((n) => sinNulos(r[n]))];
}
export type Cliente = Pick<Pool, 'query'> | PoolClient;

/** Filas de un SELECT. */
export async function sel<T extends QueryResultRow = Record<string, unknown>>(sql: string, r: Params = {}, c: Cliente = pg()): Promise<T[]> {
  const [t, v] = nombrados(sql, r);
  return (await medida<T>(c, t, v)).rows;
}
/** Primera fila (o undefined). */
export const uno = async <T extends QueryResultRow = Record<string, unknown>>(sql: string, r: Params = {}, c?: Cliente) =>
  (await sel<T>(sql, r, c))[0];
/** INSERT/UPDATE/DELETE: filas afectadas. */
export async function ej(sql: string, r: Params = {}, c: Cliente = pg()): Promise<number> {
  const [t, v] = nombrados(sql, r);
  return (await medida(c, t, v)).rowCount ?? 0;
}
/** Un número (COUNT, SUM…): primera columna de la primera fila. */
export async function num(sql: string, r: Params = {}, c?: Cliente): Promise<number> {
  const f = await uno<Record<string, unknown>>(sql, r, c);
  return Number(f ? (Object.values(f)[0] ?? 0) : 0);
}

/** Fecha y hora de Santo Domingo (UTC−4, sin horario de verano) como texto 'AAAA-MM-DD HH:MM:SS'. */
export const fechaTexto = (d: Date) => new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
