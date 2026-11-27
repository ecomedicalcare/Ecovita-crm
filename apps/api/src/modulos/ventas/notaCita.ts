import { ej, sel, uno, type Cliente } from '@/lib/pg';

/**
 * Nota de crédito TOTAL de una factura de cita (decisión de Carlos, 27-nov): el estudio no se hizo, así que
 *   - la cita vuelve a «pendiente» sin cobro (método, cuenta y cobro limpios);
 *   - su estudio en PACS se cancela si todavía no se realizó (solicitado o en proceso);
 *   - y los insumos vuelven al inventario (después de la transacción, con `devolverCita`).
 * El dinero ya lo devuelve la nota (cobro negativo) y su asiento revierte el ingreso que asentó la Agenda: por eso aquí NO se
 * cancela el asiento de la cita (se contaría dos veces); solo se desenlaza de la cita, que queda sin cobro.
 * Se llama dentro de la transacción de la nota. Devuelve los estudios de PACS cancelados y los que ya estaban hechos.
 */
export async function reabrirCitaDeNota(t: Cliente, citaId: number, uid: number, nota: string, ids: { factura: number; nota: number }): Promise<{ cancelados: string[]; hechos: string[] }> {
  const c = await uno<{ estado: string; asiento: number | null }>(`SELECT estado, asiento_id::int AS asiento FROM agenda.citas WHERE id = :c AND deleted_at IS NULL FOR UPDATE`,
    { c: citaId }, t);
  if (!c) return { cancelados: [], hechos: [] };
  // Su asiento (el ingreso que asentó la Agenda) queda, compensado por el de la nota; cambia de referencia para que un nuevo cobro
  // de esta cita no parezca un asiento duplicado (C10)
  if (c.asiento) await ej(`UPDATE contabilidad.asientos SET referencia = referencia || ' · nota ' || :nota::text WHERE id = :a`, { a: c.asiento, nota }, t);
  await ej(`UPDATE agenda.citas SET estado = 'pendiente', metodo_pago_id = NULL, cuenta_destino_tipo = NULL, caja_destino_id = NULL, banco_destino_id = NULL, asiento_id = NULL,
      pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, factura_pendiente = NULL, fecha_actualizacion = now() WHERE id = :c`, { c: citaId }, t);
  // La factura acreditada deja de ser «la factura de la cita» (índice único de una factura vigente por cita): si el paciente
  // vuelve, la cita se cobra y se factura otra vez. El enlace queda en la nota de crédito.
  await ej(`UPDATE ventas.documentos SET cita_id = CASE WHEN id = :n THEN :c::bigint END WHERE id IN (:f, :n)`, { c: citaId, f: ids.factura, n: ids.nota }, t);
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio)
    VALUES (:c, :u, 'nota_credito', :antes, 'pendiente', :t, now())`, { c: citaId, u: uid, antes: c.estado, t: `Nota de crédito ${nota}: el estudio no se realizó (cobro devuelto)` }, t);
  const cancelados = (await sel<{ n: string }>(`UPDATE pacs.estudios SET estado = 'cancelado', actualizado_por = :u, actualizado_en = now(),
      observaciones = concat_ws(' · ', nullif(observaciones, ''), :t::text) WHERE cita_id = :c AND deleted_at IS NULL AND estado IN ('solicitado', 'en_proceso')
    RETURNING numero_estudio AS n`, { c: citaId, u: uid, t: `Cancelado por la nota de crédito ${nota}` }, t)).map((x) => x.n);
  const hechos = (await sel<{ n: string }>(`SELECT numero_estudio AS n FROM pacs.estudios WHERE cita_id = :c AND deleted_at IS NULL
    AND estado NOT IN ('solicitado', 'en_proceso', 'cancelado')`, { c: citaId }, t)).map((x) => x.n);
  return { cancelados, hechos };
}
