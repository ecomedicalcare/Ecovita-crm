import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { VERSION_CONSULTA, esAdmin, puede, puedeConsultar, type Quien } from '../historia/comun';
import { registrarLog } from '../perfil/registro';

/** Lo común del Consultorio (docs/plan-consultorio.md §5): «lo mío» y quién puede atender. Se apoya en Historia y Agenda. */
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'consultorio', desc, p, { referencia: ref });

export const puedeAtender = (q: Quien) => puede(q, 'puede_atender_consultorio') && puedeConsultar(q);
export function exigirAtender(q: Quien) {
  if (!puedeAtender(q)) throw err('No tienes permiso para atender en el consultorio.', 403, 'sin_permiso');
}
/** ¿Es del médico conectado? Lo que todavía no tiene médico es de quien lo creó. El superadmin ve lo de todos. */
export function esMia(x: { medico_id?: unknown; creado_por?: unknown }, q: Quien) {
  if (esAdmin(q)) return true;
  if (Number(x.medico_id)) return !!q.med && Number(x.medico_id) === Number(q.med.id);
  return !!x.creado_por && Number(x.creado_por) === q.uid;
}

/** De qué médico se mira la bandeja: el suyo siempre; solo el superadmin pide otro o «todos» (null). */
export function medicoPedido(q: Quien, pedido: string | null): number | null {
  const mio = q.med ? Number(q.med.id) : 0;
  const otro = Number(pedido) || 0;
  if (!esAdmin(q)) {
    if (pedido === 'todos' || (otro && otro !== mio)) throw err('Solo puedes ver tu propio consultorio.', 403, 'sin_permiso');
    return mio;
  }
  if (pedido === 'todos') return null;
  return otro || mio || null;
}

export interface FilaConsulta { id: number; historia_clinica_id: number; cita_id: number | null; medico_id: number | null; creado_por: number | null; estado: string; version: string }
/** La consulta, solo si es del médico conectado (o lo pide el superadmin). La de otro responde 403. */
export async function consultaMia(q: Quien, id: number): Promise<FilaConsulta> {
  const c = await uno<FilaConsulta & Record<string, unknown>>(
    `SELECT c.id, c.historia_clinica_id, c.cita_id, c.medico_id, c.creado_por, c.estado, ${VERSION_CONSULTA.replace('actualizado_en', 'c.actualizado_en')} AS version FROM clinico.hc_consultas c
       JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
      WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('La consulta ya no existe.', 404, 'no_encontrada');
  if (!esMia(c, q)) throw err('Esta consulta es de otro médico.', 403, 'sin_permiso');
  return { ...c, id: Number(c.id), historia_clinica_id: Number(c.historia_clinica_id), cita_id: Number(c.cita_id) || null, medico_id: Number(c.medico_id) || null };
}
