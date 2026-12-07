import { ej, sel, uno, type Cliente } from '@/lib/pg';

/**
 * ag-4 · Reverso de la cita de una venta (anular la factura o nota de crédito total). Decisión D-A3 de Carlos (27-nov):
 * - la cita que **creó** la venta (origen pos o ventas, con `venta_id` de esa factura) pasa a **cancelada**: no quedan citas
 *   pendientes en el pasado;
 * - la cita que ya existía (la elegida en el POS o la de la Agenda) vuelve a **pendiente**, sin cobro.
 * H8: lo clínico que no se hizo se cancela: el estudio de PACS solicitado o en proceso y la evaluación solicitada. Lo que ya se
 * realizó queda y se avisa. Va dentro de la transacción de quien llama; los insumos se devuelven después (`devolverCita`).
 */
export async function revertirCitaVenta(t: Cliente, citaId: number, docId: number, uid: number, motivo: string) {
  const c = await uno<{ estado: string; creada: boolean }>(`SELECT estado, (coalesce(origen, '') IN ('pos', 'ventas') AND venta_id = :doc) AS creada
    FROM agenda.citas WHERE id = :c AND deleted_at IS NULL FOR UPDATE`, { c: citaId, doc: docId }, t);
  if (!c) return null;
  const nuevo = c.creada ? 'cancelada' : 'pendiente';
  await ej(`UPDATE agenda.citas SET estado = :e, pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, venta_id = NULL, factura_pendiente = NULL,
      fecha_actualizacion = now() WHERE id = :c`, { e: nuevo, c: citaId }, t);
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio)
    VALUES (:c, :u, 'anular_cobro', :antes, :e, :m, now())`, { c: citaId, u: uid, antes: c.estado, e: nuevo, m: motivo.slice(0, 250) }, t);
  return { estado: nuevo, ...(await revertirEstudiosCita(t, citaId, uid, motivo)) };
}

/** H8: cancela el estudio de PACS y la evaluación que todavía no se hicieron; devuelve lo cancelado y lo que ya estaba hecho.
 *  fin-13c: solo lo que no tiene orden (lo de antes de fin-13); lo que tiene orden lo anula `anularOrdenes` con su factura. */
export async function revertirEstudiosCita(t: Cliente, citaId: number, uid: number, motivo: string) {
  const cancelados = (await sel<{ n: string }>(`UPDATE pacs.estudios SET estado = 'cancelado', actualizado_por = :u, actualizado_en = now(),
      observaciones = concat_ws(' · ', nullif(observaciones, ''), :t::text) WHERE cita_id = :c AND orden_id IS NULL AND deleted_at IS NULL AND estado IN ('solicitado', 'en_proceso')
    RETURNING numero_estudio AS n`, { c: citaId, u: uid, t: motivo.slice(0, 200) }, t)).map((x) => x.n);
  const evals = (await sel<{ n: string }>(`UPDATE clinico.evaluaciones SET estado = 'anulado' WHERE cita_id = :c AND orden_id IS NULL AND deleted_at IS NULL AND estado = 'solicitada'
    RETURNING codigo AS n`, { c: citaId }, t)).map((x) => x.n);
  const hechos = (await sel<{ n: string }>(`SELECT numero_estudio AS n FROM pacs.estudios WHERE cita_id = :c AND orden_id IS NULL AND deleted_at IS NULL
    AND estado NOT IN ('solicitado', 'en_proceso', 'cancelado') UNION ALL SELECT codigo FROM clinico.evaluaciones WHERE cita_id = :c AND orden_id IS NULL AND deleted_at IS NULL
    AND estado NOT IN ('solicitada', 'anulado')`, { c: citaId }, t)).map((x) => x.n);
  return { cancelados: [...cancelados, ...evals], hechos };
}
