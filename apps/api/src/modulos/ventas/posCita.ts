import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { autorInv, consumirCita, devolverCita } from '../inventario/consumo';
import { exigir, s, type Quien } from './comun';

/**
 * flu-1 (docs/plan-auditoria-flujos.md §4 y decisiones D1–D4 de Carlos): la venta del POS queda en la Agenda.
 * - Si el cajero eligió una cita pendiente de hoy del paciente, se cobra ESA (no se crea otra).
 * - Si no, y se vendió algún servicio, se crea una cita completada y pagada con la hora exacta de la venta, el médico
 *   elegido en el POS y los servicios como estudios. A consumidor final también (D1): la cita lo dice y se puede convertir en
 *   paciente después.
 * El asiento es uno solo, el de la factura de Ventas: la cita no se asienta (I3). El inventario se consume una vez por la
 * cita (I7). Al anular la factura, la cita vuelve a pendiente sin cobrar (D4).
 */
type Linea = { item_id?: unknown; descripcion?: unknown; cantidad?: unknown; precio?: unknown };

export async function citaDeVentaPos(q: Quien, docId: number, venta: Record<string, unknown>, cuando: string | null, p: Peticion): Promise<{ cita: number | null; aviso: string }> {
  const d = await uno<{ numero: string; total: number; paciente_id: number | null; cliente: string; rnc: string; correo: string; tel: string }>(`SELECT coalesce(numero, '') AS numero,
      total::float AS total, coalesce(paciente_id, (SELECT k.paciente_id FROM finanzas.contactos k WHERE k.id = contacto_id))::int AS paciente_id, cliente_nombre AS cliente, coalesce(cliente_rnc, '') AS rnc, coalesce(cliente_correo, '') AS correo,
      coalesce(cliente_telefono, '') AS tel FROM ventas.documentos WHERE id = :id`, { id: docId });
  if (!d) return { cita: null, aviso: '' };
  const medico = Number(venta.medico_id) || null, elegida = Number(venta.cita_id) || 0, en = cuando || new Date().toISOString();
  const r = await tx(async (t) => {
    let cid = 0;
    if (elegida) {
      cid = (await uno<{ id: number }>(`UPDATE agenda.citas SET estado = 'completada', pagado_at = :en::timestamptz, pagado_por = :u, monto_pagado = coalesce(costo_final, :total),
          medico_id = coalesce(:med, medico_id), fecha_actualizacion = now() WHERE id = :id AND deleted_at IS NULL AND pagado_at IS NULL
          AND estado NOT IN ('cancelada', 'no_show') RETURNING id::int AS id`, { en, u: q.uid, total: d.total, med: medico, id: elegida }, t))?.id ?? 0;
      if (!cid) return { cid: 0, aviso: 'La cita elegida ya estaba cobrada o cancelada: la factura quedó sin cita.' };
    } else {
      const ls = (Array.isArray(venta.lineas) ? venta.lineas : []) as Linea[];
      const ids = ls.map((l) => Number(l.item_id) || 0).filter(Boolean);
      const items = new Map((await sel<{ id: number; tipo: string; dur: number | null }>(`SELECT id::int AS id, coalesce(tipo_item, 'servicio') AS tipo, duracion_minutos AS dur
        FROM finanzas.items WHERE id = ANY(:ids::bigint[])`, { ids }, t)).map((x) => [x.id, x]));
      const servicios = ls.filter((l) => items.get(Number(l.item_id))?.tipo !== 'producto');
      if (!servicios.length) return { cid: 0, aviso: '' }; // solo productos: no hay cita
      const pac = d.paciente_id ? await uno<{ n: string; a: string; ced: string; tel: string; mail: string }>(`SELECT coalesce(nombre, '') AS n, coalesce(apellido, '') AS a,
          coalesce(cedula, '') AS ced, coalesce(telefono, '') AS tel, coalesce(email, '') AS mail FROM clinico.pacientes WHERE id = :id`, { id: d.paciente_id }, t) : null;
      const total = (l: Linea) => Math.round((Number(l.cantidad) || 1) * (Number(l.precio) || 0) * 100) / 100;
      const resumen = servicios.map((l) => s(l.descripcion)).join(', ').slice(0, 250);
      const final = !pac;
      cid = (await uno<{ id: number }>(`INSERT INTO agenda.citas (nombre, paciente_nombre, paciente_apellido, estudio, item_id, costo_original, costo_final, email, telefono,
          cedula_pasaporte, medico_id, paciente_id, fecha, estado, origen, pagado_at, pagado_por, monto_pagado, notas, fecha_registro, hora_llegada)
        VALUES (:nombre, :pn, :pa, :est, :item, :bruto, :total, :mail, :tel, :ced, :med, :pid, :en::timestamptz, 'completada', 'pos', :en::timestamptz, :u, :total, :notas, now(), :en::timestamptz)
        RETURNING id::int AS id`, { nombre: pac ? `${pac.n} ${pac.a}`.trim() : d.cliente || 'Consumidor final', pn: pac?.n ?? (d.cliente || 'Consumidor final'), pa: pac?.a ?? '',
        est: resumen, item: Number(servicios[0]!.item_id) || null, bruto: servicios.reduce((a, l) => a + total(l), 0), total: servicios.reduce((a, l) => a + total(l), 0), mail: pac?.mail || d.correo || null,
        tel: pac?.tel || d.tel || null, ced: pac?.ced || d.rnc || null, med: medico, pid: d.paciente_id, en, u: q.uid,
        notas: `Venta del POS ${d.numero}${final ? ' · consumidor final: se puede convertir en paciente desde esta cita' : ''}` }, t))!.id;
      for (const [o, l] of servicios.entries())
        await ej(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, medico_id, duracion_minutos, orden, creado_en) VALUES (:c, :i, :e, :co, :m, :du, :o, now())`,
          { c: cid, i: Number(l.item_id) || null, e: s(l.descripcion).slice(0, 250), co: total(l), m: medico, du: items.get(Number(l.item_id))?.dur ?? null, o }, t);
    }
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'cobrar', 'completada', :t, now())`,
      { c: cid, u: q.uid, t: `Cobrada en el POS · factura ${d.numero}` }, t);
    // Si la cita ya tuviera otra factura vigente, el índice único (055) lo impide y se avisa
    const ok = await ej(`UPDATE ventas.documentos SET cita_id = :c, origen = 'pos' WHERE id = :id`, { c: cid, id: docId }, t).then(() => true, () => false);
    if (!ok) throw new Error('Esa cita ya tiene otra factura vigente.');
    return { cid, aviso: '' };
  }).catch((e: Error) => ({ cid: 0, aviso: `La factura quedó emitida, pero no se pudo registrar en la Agenda: ${e.message}` }));
  if (r.cid) await consumirCita(r.cid, await autorInv(q.uid), p).catch(() => null);
  return { cita: r.cid || null, aviso: r.aviso };
}

/** D4: al anular la factura de una venta del POS, su cita vuelve a «pendiente» sin cobrar y el inventario se devuelve. */
/**
 * flu-1 / D4: la cita de una venta del POS anulada vuelve a pendiente sin cobrar. flu-2 / H7: va dentro de la transacción
 * de la anulación (si falla, no queda la factura anulada con la cita completada); los insumos se devuelven después.
 */
export async function reabrirCitaPos(t: Parameters<typeof ej>[2], docId: number, uid: number) {
  const c = await uno<{ id: number }>(`UPDATE agenda.citas c SET estado = 'pendiente', pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, fecha_actualizacion = now()
    FROM ventas.documentos d WHERE d.id = :doc AND d.origen = 'pos' AND c.id = d.cita_id AND c.deleted_at IS NULL RETURNING c.id::int AS id`, { doc: docId }, t);
  if (!c) return null;
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'anular_cobro', 'pendiente', 'Factura del POS anulada', now())`,
    { c: c.id, u: uid }, t);
  return c.id;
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
  const d = await uno<{ cita: number; estado: string; pagado: number; total: number }>(`SELECT cita_id::int AS cita, estado, pagado::float AS pagado, total::float AS total
    FROM ventas.documentos WHERE id = :id AND origen = 'pos' AND cita_id IS NOT NULL AND deleted_at IS NULL`, { id: docId }, t);
  if (!d || d.estado === 'anulada') return;
  const sinCobro = d.pagado <= 0, pagada = d.estado === 'pagada';
  if (!sinCobro && !pagada) return;
  const c = await uno<{ id: number }>(sinCobro
    ? `UPDATE agenda.citas SET pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, fecha_actualizacion = now() WHERE id = :c AND pagado_at IS NOT NULL RETURNING id::int AS id`
    : `UPDATE agenda.citas SET pagado_at = now(), pagado_por = :u, monto_pagado = :tot, fecha_actualizacion = now() WHERE id = :c AND pagado_at IS NULL AND deleted_at IS NULL AND estado NOT IN ('cancelada', 'no_show') RETURNING id::int AS id`,
  { c: d.cita, u: uid, tot: d.total }, t);
  if (c) await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, :a, NULL, :t, now())`,
    { c: c.id, u: uid, a: sinCobro ? 'anular_cobro' : 'cobrar', t: sinCobro ? 'Cobro de la factura del POS anulado: la cita queda por cobrar' : 'Factura del POS cobrada en Ventas' }, t);
}
