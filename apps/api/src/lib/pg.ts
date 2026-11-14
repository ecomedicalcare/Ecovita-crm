import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { env } from './env';

/**
 * Conexión a PostgreSQL (docs/postgres/plan.md). El servidor de SmarterASP está detrás de PgBouncer (puerto 6432):
 * se usan solo consultas con parámetros $1… sin nombre (protocolo extendido sin sentencias preparadas con nombre) y
 * nada de estado de sesión; lo que deba ir junto va en una transacción (`tx`), que PgBouncer mantiene en una conexión.
 */
declare global {
  // Reutiliza el pool entre recargas de `next dev`.
  var __pgPool: Pool | undefined;
}

export const pgConfigurado = () => !!(env().PGHOST && env().PGDATABASE && env().PGUSER);

export function pg(): Pool {
  if (!globalThis.__pgPool) {
    const e = env();
    globalThis.__pgPool = new Pool({
      host: e.PGHOST, port: e.PGPORT, database: e.PGDATABASE, user: e.PGUSER, password: e.PGPASSWORD,
      ssl: e.PGSSL ? { rejectUnauthorized: false } : undefined,
      max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, application_name: 'ecognia',
    });
  }
  return globalThis.__pgPool;
}

export async function q<T extends QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pg().query<T>(sql, params)).rows;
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
