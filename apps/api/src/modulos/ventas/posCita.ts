import { ej, sel, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { autorInv, devolverCita } from '../inventario/consumo';
import { revertirCitaVenta } from './citaReverso';
import { exigir, s, type Quien } from './comun';

/**
 * La cita de una venta (POS o Ventas) se crea en `citaVenta.ts` dentro de la emisión (ag-4, camino A). Aquí queda lo que
 * pasa después: el reverso al anular, las citas de hoy que ofrece el POS y el cobro sincronizado.
 *
 * flu-1 / D4 y ag-4 / D-A3: al anular la factura de una venta (POS o Ventas), su cita se revierte en la misma transacción:
 * la que creó la venta queda cancelada y la que ya existía vuelve a pendiente; PACS y la evaluación no hechos se cancelan
 * (H8). Los insumos se devuelven después.
 */
export async function reabrirCitaPos(t: Cliente, docId: number, uid: number) {
  const d = await uno<{ cita: number; numero: string }>(`SELECT cita_id::int AS cita, coalesce(numero, '') AS numero FROM ventas.documentos
    WHERE id = :doc AND origen <> 'cita' AND cita_id IS NOT NULL`, { doc: docId }, t);
  if (!d) return null;
  const r = await revertirCitaVenta(t, d.cita, docId, uid, `Factura ${d.numero} anulada`);
  return r ? d.cita : null;
}
export const devolverCitaPos = async (q: Quien, citaId: number, p: Peticion) => devolverCita(citaId, await autorInv(q.uid), p);

/** Citas de hoy del paciente que todavía no se cobraron: el POS ofrece cobrar una de ellas en vez de crear otra. */
export async function citasHoyPaciente(q: Quien, tipo: string, id: number) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  // Un cliente de Contactos enlazado a un paciente es ese paciente (así lo devuelve la búsqueda después de su primera factura)
  const pid = tipo === 'contacto' ? (await uno<{ p: number | null }>('SELECT paciente_id::int AS p FROM finanzas.contactos WHERE id = :id AND deleted_at IS NULL', { id }))?.p ?? 0 : id;
  if (!pid) return [];
  return sel<{ id: number; hora: string; estudio: string; medico_id: number | null; medico: string; costo: number }>(`SELECT c.id::int AS id,
      to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'HH12:MI a.m.') AS hora, coalesce(c.estudio, '') AS estudio, c.medico_id::int AS medico_id,
      coalesce(btrim(m.nombre || ' ' || coalesce(m.apellido, '')), '') AS medico, coalesce(c.costo_final, 0)::float AS costo
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
    WHERE c.paciente_id = :p AND c.deleted_at IS NULL AND c.pagado_at IS NULL AND c.estado NOT IN ('cancelada', 'no_show', 'completada')
      AND (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date = (now() AT TIME ZONE 'America/Santo_Domingo')::date ORDER BY c.fecha`, { p: pid });
}

/**
 * flu-1 · Cobro de una venta del POS anulado o vuelto a cobrar (la factura sigue vigente): la cita refleja lo cobrado.
 * Sin cobros vigentes → la cita queda sin cobrar (su estado no cambia: el servicio se dio); pagada otra vez → cobrada.
 */
export async function sincronizarCitaPos(t: Parameters<typeof ej>[2], docId: number, uid: number) {
  const d = await uno<{ cita: number; estado: string; pagado: number }>(`SELECT cita_id::int AS cita, estado, pagado::float AS pagado
    FROM ventas.documentos WHERE id = :id AND origen <> 'cita' AND cita_id IS NOT NULL AND deleted_at IS NULL`, { id: docId }, t); // H13: POS o Ventas
  if (!d || d.estado === 'anulada') return;
  const sinCobro = d.pagado <= 0, pagada = d.estado === 'pagada';
  if (!sinCobro && !pagada) return;
  const c = await uno<{ id: number }>(sinCobro
    ? `UPDATE agenda.citas SET pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, fecha_actualizacion = now() WHERE id = :c AND pagado_at IS NOT NULL RETURNING id::int AS id`
    // ag-4 / H3 y H7: cobrada a la hora del último cobro (lo vendido sin conexión lleva su hora real) y por su costo, no el total con productos
    : `UPDATE agenda.citas SET pagado_at = coalesce((SELECT max(fecha) FROM ventas.cobros WHERE documento_id = :doc AND anulado_en IS NULL), now()), pagado_por = :u,
        monto_pagado = costo_final, fecha_actualizacion = now() WHERE id = :c AND pagado_at IS NULL AND deleted_at IS NULL AND estado NOT IN ('cancelada', 'no_show') RETURNING id::int AS id`,
  { c: d.cita, u: uid, doc: docId }, t);
  if (c) await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, :a, NULL, :t, now())`,
    { c: c.id, u: uid, a: sinCobro ? 'anular_cobro' : 'cobrar', t: sinCobro ? 'Cobro de la factura anulado: la cita queda por cobrar' : 'Factura cobrada en Ventas' }, t);
}
