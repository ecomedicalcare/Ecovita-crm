import { sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import type { Peticion } from '../acceso/registro';

/**
 * registrarLog() de includes/logger.php: anota en activity_logs quién hizo qué, con los datos de antes y después y la
 * referencia (p. ej. el usuario afectado) cuando la tabla tiene esas columnas. logUsuario = módulo «usuarios».
 */
export async function registrarLog(
  actor: number,
  accion: string,
  modulo: string,
  descripcion: string,
  p: Peticion,
  extra: { antes?: unknown; nuevos?: unknown; referencia?: number } = {},
) {
  const cols = ['admin_user_id', 'accion', 'modulo', 'descripcion', 'ip_address', 'user_agent'];
  const r: Record<string, unknown> = { admin_user_id: actor, accion, modulo, descripcion: descripcion.slice(0, 1000), ip_address: p.ip, user_agent: p.ua.slice(0, 500) };
  const opcional = async (col: string, valor: unknown) => {
    if (valor !== undefined && (await columnaExiste('activity_logs', col))) {
      cols.push(col);
      r[col] = typeof valor === 'string' || typeof valor === 'number' ? valor : JSON.stringify(valor);
    }
  };
  await opcional('datos_anteriores', extra.antes);
  await opcional('datos_nuevos', extra.nuevos);
  await opcional('referencia_id', extra.referencia);
  try {
    await sequelize().query(`INSERT INTO activity_logs (${cols.join(', ')}) VALUES (${cols.map((c) => `:${c}`).join(', ')})`, { replacements: r });
  } catch {
    console.error(`[registro] ${accion}: ${descripcion}`);
  }
}

export const logUsuario = (actor: number, accion: string, descripcion: string, ref: number, p: Peticion, antes?: unknown, nuevos?: unknown) =>
  registrarLog(actor, accion, 'usuarios', descripcion, p, { antes, nuevos, referencia: ref });
