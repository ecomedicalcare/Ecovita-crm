import { q, tx } from '@/lib/pg';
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
    await tx(async (c) => {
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
