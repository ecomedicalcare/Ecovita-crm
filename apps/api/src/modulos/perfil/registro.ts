import { HttpError } from '@/lib/http';
import { ej, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';

/**
 * registrarLog de includes/logger.php: anota en sistema.auditoria quién hizo qué, con los datos de antes y después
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
  extra: { antes?: unknown; nuevos?: unknown; referencia?: number; estricto?: boolean; tx?: Cliente } = {},
) {
  try {
    await ej(
      `INSERT INTO sistema.auditoria (usuario_id, accion, modulo, descripcion, ip, agente, antes, despues, referencia_id)
       VALUES (:uid, :accion, :modulo, :desc, :ip, :ua, :antes::jsonb, :despues::jsonb, :ref)`,
      {
        uid: actor || null, accion, modulo, desc: descripcion.slice(0, 1000), ip: p.ip, ua: p.ua.slice(0, 500),
        antes: comoJson(extra.antes), despues: comoJson(extra.nuevos), ref: extra.referencia ?? null,
      },
      extra.tx,
    );
  } catch {
    // La descripción puede llevar el nombre de un paciente: al registro del servidor solo va qué acción no se pudo anotar
    console.error(`[registro] no se pudo anotar ${modulo}/${accion}${extra.referencia ? ` #${extra.referencia}` : ''}`);
    // SEG-7 (Carlos, 14-dic-2026): una exportación privada (nómina, pacientes) no sale si la bitácora no la pudo anotar
    // pap-4: dentro de una transacción (borrar para siempre), si no se anota no se hace
    if (extra.tx) throw new HttpError(503, 'No se pudo anotar en la bitácora, así que no se borró nada. Inténtalo de nuevo en un momento.', 'bitacora');
    if (extra.estricto) throw new HttpError(503, 'No se pudo anotar la descarga en la bitácora: inténtalo de nuevo en un momento.', 'bitacora');
  }
}

export const logUsuario = (actor: number, accion: string, descripcion: string, ref: number, p: Peticion, antes?: unknown, nuevos?: unknown) =>
  registrarLog(actor, accion, 'usuarios', descripcion, p, { antes, nuevos, referencia: ref });
