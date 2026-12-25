import { pg, q, tx } from '@/lib/pg';
import { MIGRACIONES } from './sql.generado';

/**
 * Aplica las migraciones de sql/pg/ en orden, cada una en su transacción, y las anota en sistema.migraciones con su
 * huella (sha). Si una ya aplicada cambió, se avisa (no se vuelve a correr a ciegas): toda corrección va en una nueva.
 */
export interface EstadoMigracion { version: string; nombre: string; aplicada: string | null; cambiada: boolean }

const TABLA = `CREATE TABLE IF NOT EXISTS sistema.migraciones (
  version text PRIMARY KEY, nombre text NOT NULL, sha text NOT NULL, aplicada_en timestamptz NOT NULL DEFAULT now())`;

async function aplicadas(): Promise<Map<string, { sha: string; en: string }>> {
  await q('CREATE SCHEMA IF NOT EXISTS sistema');
  await q(TABLA);
  return new Map((await q<{ version: string; sha: string; en: string }>("SELECT version, sha, to_char(aplicada_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS en FROM sistema.migraciones"))
    .map((r) => [r.version, { sha: r.sha, en: r.en }]));
}

export async function estadoEsquema(): Promise<EstadoMigracion[]> {
  const hechas = await aplicadas();
  return MIGRACIONES.map((m) => ({ version: m.version, nombre: m.nombre, aplicada: hechas.get(m.version)?.en ?? null, cambiada: !!hechas.get(m.version) && hechas.get(m.version)!.sha !== m.sha }));
}

/**
 * Una migración que empieza con `-- sin-transaccion` (los `CREATE INDEX CONCURRENTLY`, que no bloquean la tabla pero
 * no pueden ir dentro de BEGIN) corre sentencia por sentencia. Si un intento anterior dejó un índice a medias
 * (inválido), se borra antes, porque `IF NOT EXISTS` lo daría por hecho.
 */
const SIN_TX = '-- sin-transaccion';
async function sinTransaccion(m: { version: string; nombre: string; sha: string; sql: string }): Promise<void> {
  const sentencias = m.sql.replace(/^\s*--.*$/gm, '').split(/;\s*$/m).map((x) => x.trim()).filter(Boolean);
  const c = await pg().connect();
  try {
    await c.query('SET statement_timeout = 0');
    await c.query('SET lock_timeout = 0');
    for (const s of sentencias) {
      const ind = /CREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\s+IF\s+NOT\s+EXISTS\s+(\w+)\s+ON\s+(\w+)\./i.exec(s);
      if (ind) {
        const r = await c.query<{ invalido: boolean }>(
          'SELECT NOT i.indisvalid AS invalido FROM pg_index i JOIN pg_class x ON x.oid = i.indexrelid JOIN pg_namespace n ON n.oid = x.relnamespace WHERE x.relname = $1 AND n.nspname = $2',
          [ind[1], ind[2]]);
        if (r.rows[0]?.invalido) await c.query(`DROP INDEX CONCURRENTLY IF EXISTS ${ind[2]}.${ind[1]}`);
      }
      await c.query(s);
    }
    await c.query('INSERT INTO sistema.migraciones (version, nombre, sha) VALUES ($1, $2, $3)', [m.version, m.nombre, m.sha]);
  } finally {
    await c.query('RESET statement_timeout').catch(() => undefined);
    await c.query('RESET lock_timeout').catch(() => undefined);
    c.release();
  }
}

export async function aplicarEsquema(): Promise<{ aplicadas: string[]; avisos: string[] }> {
  const hechas = await aplicadas();
  const out: string[] = [];
  const avisos: string[] = [];
  for (const m of MIGRACIONES) {
    const h = hechas.get(m.version);
    if (h) {
      if (h.sha !== m.sha) avisos.push(`${m.nombre} cambió después de aplicarse: la corrección debe ir en una migración nueva.`);
      continue;
    }
    if (m.sql.startsWith(SIN_TX)) await sinTransaccion(m);
    else await tx(async (c) => {
      // Una migración puede crear índices sobre tablas grandes o esperar un bloqueo: sin los topes del rol (096)
      await c.query('SET LOCAL statement_timeout = 0');
      await c.query('SET LOCAL lock_timeout = 0');
      await c.query(m.sql);
      await c.query('INSERT INTO sistema.migraciones (version, nombre, sha) VALUES ($1, $2, $3)', [m.version, m.nombre, m.sha]);
    });
    out.push(m.nombre);
  }
  return { aplicadas: out, avisos };
}
