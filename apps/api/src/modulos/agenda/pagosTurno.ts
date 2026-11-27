import { ej, uno, type Cliente } from '@/lib/pg';
import { sesionAbierta } from '../ventas/caja';
import { metodoDe } from '../ventas/desdeCita';

/**
 * ag-2b / H1 · Lo cobrado en la Agenda sin factura entra al turno de caja de quien cobra (decisión de Carlos: manda el
 * cierre de Ventas). Cada cobro queda en `agenda.cita_pagos` con su turno y su método. Si la cita después se factura y
 * ese cobro pasa a un turno de Ventas, el turno no lo cuenta dos veces (misma regla que `SOLO_EN_VENTAS`).
 * Al anularse: si su turno ya cerró, la devolución queda en el turno abierto de quien anula (como H8 de flu-2).
 */
export async function registrarPagoCita(t: Cliente, citaId: number, uid: number, v: { metodo: number; nombre: string; tipo: string; caja: number | null; banco: number | null }) {
  const turno = await sesionAbierta(uid, t);
  await ej(`INSERT INTO agenda.cita_pagos (cita_id, metodo_pago_id, cuenta_destino_tipo, banco_destino_id, caja_destino_id, monto, creado_en, caja_sesion_id, metodo, creado_por)
    SELECT :c, :m, :tipo, :banco, :caja, coalesce(costo_final, 0), now(), :turno, :met, :u FROM agenda.citas WHERE id = :c`,
  { c: citaId, m: v.metodo, tipo: v.tipo, banco: v.banco, caja: v.caja, turno, met: metodoDe(v.nombre), u: uid }, t);
  return turno;
}

/** `devolver`: false cuando el dinero ya lo devuelve otro documento (nota de crédito): solo se cierra el registro. */
export async function anularPagoCita(t: Cliente, citaId: number, uid: number, devolver = true) {
  const p = await uno<{ id: number; cerrado: boolean }>(`SELECT p.id::int AS id, coalesce(s.estado <> 'abierta', false) AS cerrado FROM agenda.cita_pagos p
    LEFT JOIN ventas.caja_sesiones s ON s.id = p.caja_sesion_id WHERE p.cita_id = :c AND p.anulado_en IS NULL AND p.deleted_at IS NULL ORDER BY p.id DESC LIMIT 1 FOR UPDATE OF p`, { c: citaId }, t);
  if (!p) return;
  const dv = devolver && p.cerrado ? await sesionAbierta(uid, t) : null;
  await ej(`UPDATE agenda.cita_pagos SET anulado_en = now(), anulado_caja_sesion_id = :dv WHERE id = :id`, { dv, id: p.id }, t);
}

/** Turno abierto de quien cobra y su caja física (para que el efectivo entre a esa caja). */
export const turnoDe = async (uid: number, t?: Cliente) =>
  (await uno<{ id: number; caja: number | null }>(`SELECT id::int AS id, caja_chica_id::int AS caja FROM ventas.caja_sesiones WHERE usuario_id = :u AND estado = 'abierta'`, { u: uid }, t)) ?? null;
