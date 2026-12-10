import { pgConfigurado, q } from '@/lib/pg';
import { estadoEsquema, type EstadoMigracion } from './esquema';

/**
 * Estado de la base de Ecognia (lim-1, Carlos 10-dic-2026): conexión a PostgreSQL y migraciones del esquema. Vivía en
 * /migracion; se separó para poder borrar la copia del sistema anterior sin perder la instalación de las migraciones.
 */
export interface Conexion { ok: boolean; version?: string; base?: string; usuario?: string; zona?: string; error?: string }
export interface EstadoBase { configurado: boolean; conexion: Conexion; esquema: EstadoMigracion[] }

export async function estadoBase(): Promise<EstadoBase> {
  const r: EstadoBase = { configurado: pgConfigurado(), conexion: { ok: false }, esquema: [] };
  if (!r.configurado) return r;
  try {
    const [v] = await q<{ version: string; base: string; usuario: string; zona: string }>(
      "SELECT current_setting('server_version') AS version, current_database() AS base, current_user AS usuario, current_setting('TimeZone') AS zona");
    r.conexion = { ok: true, ...v };
    r.esquema = await estadoEsquema();
  } catch (e) {
    r.conexion = { ok: false, error: (e as Error).message };
  }
  return r;
}
