import { sel, uno, type Cliente } from '@/lib/pg';
import { err } from '../ventas/comun';
import { SERVICIO_SQL } from './ordenes';
import { registroDeOrden, type Registro } from './registro';

/**
 * fin-13e · Urgencias sin factura (D1 y D2 de Carlos, `docs/auditoria/flujo-6-clinico.md` §7 y §9.2).
 * Con fin-13, quien tiene «Atender sin factura (urgencias)» completa la cita con un motivo: cada servicio clínico deja su
 * orden `sin_factura`, «Por facturar», con su estudio PACS o su evaluación. Al emitirse la factura, la línea adopta la
 * orden en la misma transacción (`adoptarOrden`). Lo no urgente no se firma hasta facturarse; lo urgente sí (D1).
 */
export const MOTIVO_MIN = 10;
export interface SinFactura { motivo: string; urgente: boolean }

/** Lee y valida lo que manda la pantalla: motivo de al menos 10 letras (CHECK de la 081) y si es urgente. */
export function sinFacturaDe(v: unknown): SinFactura | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, motivo = String(o.motivo ?? '').trim().slice(0, 500);
  if (motivo.length < MOTIVO_MIN) throw err(`Escribe el motivo para atender sin factura (al menos ${MOTIVO_MIN} letras).`, 400, 'motivo');
  return { motivo, urgente: o.urgente === true || o.urgente === '1' };
}

/** Dentro de la transacción de completar la cita: una orden «Por facturar» por cada servicio clínico que aún no tiene orden. */
export async function ordenesSinFactura(t: Cliente, citaId: number, uid: number, s: SinFactura): Promise<{ ordenes: number; ids: number[]; registros: Registro[] }> {
  const c = await uno<{ pid: number | null; med: number | null }>(`SELECT paciente_id::int AS pid, medico_id::int AS med FROM agenda.citas WHERE id = :c`, { c: citaId }, t);
  if (!c?.pid) throw err('Vincula la ficha del paciente a la cita antes de atenderla sin factura: la orden clínica necesita su paciente.', 409, 'sin_paciente');
  const es = await sel<{ ce: number; item: number; servicio: string; med: number | null }>(`SELECT ce.id::int AS ce, ce.item_id::int AS item, ${SERVICIO_SQL} AS servicio,
      ce.medico_id::int AS med FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
    WHERE ce.cita_id = :c AND ce.deleted_at IS NULL AND ${SERVICIO_SQL} <> 'ninguno'
      AND NOT EXISTS (SELECT 1 FROM clinico.ordenes o WHERE o.cita_estudio_id = ce.id AND o.estado <> 'anulada') ORDER BY ce.orden, ce.id`, { c: citaId }, t);
  const r = { ordenes: 0, ids: [] as number[], registros: [] as Registro[] };
  for (const e of es) {
    const o = await uno<{ id: number }>(`INSERT INTO clinico.ordenes (servicio, origen, paciente_id, cita_id, cita_estudio_id, item_id, por_facturar, urgente,
        motivo_sin_factura, autorizado_por, creado_por) VALUES (:s, 'sin_factura', :p, :c, :ce, :i, true, :u, :m, :uid, :uid) RETURNING id::int AS id`,
    { s: e.servicio, p: c.pid, c: citaId, ce: e.ce, i: e.item, u: s.urgente, m: s.motivo, uid }, t);
    r.ordenes++;
    r.ids.push(o!.id);
    const reg = await registroDeOrden(t, { id: o!.id, servicio: e.servicio, paciente: c.pid, cita: citaId, item: e.item, ce: e.ce, medico: e.med ?? c.med, uid });
    if (reg) r.registros.push(reg);
  }
  return r;
}

/**
 * Al emitir la factura (dentro de `ordenesDeFactura`): la orden «Por facturar» del mismo estudio de la cita o, si la línea
 * no sale de la cita, la más vieja del paciente con el mismo ítem, pasa a esa línea y unidad. Devuelve si la adoptó.
 */
export async function adoptarOrden(t: Cliente, a: { pid: number; doc: number; linea: number; unidad: number; item: number; ce: number | null; cita: number | null }): Promise<boolean> {
  const o = await uno<{ id: number }>(`UPDATE clinico.ordenes SET factura_id = :f, factura_linea_id = :l, unidad = :u, por_facturar = false
    WHERE id = (SELECT id FROM clinico.ordenes WHERE por_facturar AND estado <> 'anulada' AND paciente_id = :p
      AND (cita_estudio_id = :ce OR (:ce::bigint IS NULL AND item_id = :i)) ORDER BY (cita_id IS NOT DISTINCT FROM :c::bigint) DESC, creado_en, id LIMIT 1 FOR UPDATE)
      AND NOT EXISTS (SELECT 1 FROM clinico.ordenes x WHERE x.factura_linea_id = :l AND x.unidad = :u AND x.estado <> 'anulada') RETURNING id::int AS id`,
  { f: a.doc, l: a.linea, u: a.unidad, p: a.pid, ce: a.ce, i: a.item, c: a.cita }, t); // la de la misma cita primero
  return !!o;
}
