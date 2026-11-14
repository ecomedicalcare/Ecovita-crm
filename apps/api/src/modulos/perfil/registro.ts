import { ej } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';

/**
 * registrarLog() de includes/logger.php: anota en sistema.auditoria quién hizo qué, con los datos de antes y después
 * (jsonb) y la referencia (p. ej. el usuario afectado). logUsuario = módulo «usuarios».
 */
const comoJson = (v: unknown) => (v === undefined ? null : JSON.stringify(typeof v === 'string' ? safe(v) : v));
function safe(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return { texto: s };
  }
}

export async function registrarLog(
  actor: number,
  accion: string,
  modulo: string,
  descripcion: string,
  p: Peticion,
  extra: { antes?: unknown; nuevos?: unknown; referencia?: number } = {},
) {
  try {
    await ej(
      `INSERT INTO sistema.auditoria (usuario_id, accion, modulo, descripcion, ip, agente, antes, despues, referencia_id)
       VALUES (:uid, :accion, :modulo, :desc, :ip, :ua, :antes::jsonb, :despues::jsonb, :ref)`,
      {
        uid: actor || null, accion, modulo, desc: descripcion.slice(0, 1000), ip: p.ip, ua: p.ua.slice(0, 500),
        antes: comoJson(extra.antes), despues: comoJson(extra.nuevos), ref: extra.referencia ?? null,
      },
    );
  } catch {
    console.error(`[registro] ${accion}: ${descripcion}`);
  }
}

export const logUsuario = (actor: number, accion: string, descripcion: string, ref: number, p: Peticion, antes?: unknown, nuevos?: unknown) =>
  registrarLog(actor, accion, 'usuarios', descripcion, p, { antes, nuevos, referencia: ref });
