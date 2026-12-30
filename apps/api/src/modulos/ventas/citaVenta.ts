import { redondear2 as r2 } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { err, s } from './comun';

/**
 * ag-4 · camino A (docs/auditoria/flujo-4-sin-cita.md, decisiones de Carlos del 27-nov): la factura de un estudio queda en
 * la Agenda, igual si se hace en Ventas o en el POS.
 * - Se llama DENTRO de la transacción de `emitirVenta`. Si falla, no se emite: no queda una factura sin su cita (I9).
 * - Un estudio es un ítem con «Se agenda» (`items.requiere_cita`, D-A1). Solo productos: no hay cita.
 * - Ventas crea la cita si hay paciente (el de la factura, el del contacto o el «paciente atendido» de una empresa,
 *   D-A4). El POS también la crea a consumidor final (D1 de flu-1).
 * - La cita nace **completada** a la hora de la factura (D-A2) y **sin cobrar**: `sincronizarCitaPos` la marca cobrada
 *   cuando la factura queda pagada (H3: una venta a crédito no es dinero).
 * - Un estudio por línea con su médico (H11) y el monto neto de la línea (H7). Una cita por factura (`citas.venta_id`,
 *   índice único).
 * - La cita elegida en el POS tiene que ser del mismo paciente, de hoy, sin cobrar y sin otra factura (H6).
 * Lo clínico (insumos, PACS y evaluación) se hace después del commit con `realizarCita`.
 */
export interface OpcCita { pos?: boolean; elegida?: number; medico?: number | null; en?: string | null; /** fin-13f: se cobra al momento o es el lote a la ARS: no cuenta contra el límite de crédito. */ sinLimite?: boolean }
export interface CitaCreada { cita: number; paciente: number | null; nueva: boolean }

export async function citaDeVenta(t: Cliente, docId: number, uid: number, o: OpcCita = {}): Promise<CitaCreada | null> {
  const d = await uno<{ numero: string; origen: string; cita: number | null; pid: number | null; cliente: string; rnc: string; correo: string; tel: string; en: string }>(`SELECT
      coalesce(d.numero, '') AS numero, d.origen, d.cita_id::int AS cita, coalesce(d.paciente_atendido_id, d.paciente_id, k.paciente_id)::int AS pid,
      d.cliente_nombre AS cliente, coalesce(d.cliente_rnc, '') AS rnc, coalesce(d.cliente_correo, '') AS correo, coalesce(d.cliente_telefono, '') AS tel,
      coalesce(:en::timestamptz, d.emitida_en, now())::text AS en
    FROM ventas.documentos d LEFT JOIN finanzas.contactos k ON k.id = d.contacto_id WHERE d.id = :id`, { id: docId, en: o.en ?? null }, t);
  if (!d || d.origen === 'cita' || d.cita) return null; // la de la Agenda ya tiene su cita
  if (o.pos) await ej(`UPDATE ventas.documentos SET origen = 'pos' WHERE id = :id`, { id: docId }, t);
  const medico = Number(o.medico) || null;
  if (medico) await ej(`UPDATE ventas.lineas SET medico_id = coalesce(medico_id, :m) WHERE documento_id = :id`, { m: medico, id: docId }, t);
  const ls = await sel<LineaEstudio>(`SELECT l.item_id::int AS item, l.descripcion AS desc,
      (l.subtotal - l.descuento)::float AS neto, l.medico_id::int AS med, i.duracion_minutos AS dur
    FROM ventas.lineas l JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :id AND i.requiere_cita ORDER BY l.orden`, { id: docId }, t);

  if (o.elegida) {
    // H6: la cita elegida en el POS es del mismo paciente, de hoy, sin cobrar y sin otra factura vigente
    const c = await uno<{ id: number; pid: number | null; hoy: boolean; cob: number }>(`SELECT id::int AS id, paciente_id::int AS pid, cobertura::float AS cob,
        (fecha AT TIME ZONE 'America/Santo_Domingo')::date = (:en::timestamptz AT TIME ZONE 'America/Santo_Domingo')::date AS hoy
      FROM agenda.citas WHERE id = :c AND deleted_at IS NULL AND pagado_at IS NULL AND estado NOT IN ('cancelada', 'no_show') FOR UPDATE`, { c: o.elegida, en: d.en }, t);
    if (!c) throw err('La cita elegida ya no está disponible (cobrada, cancelada o borrada): elige otra o vende sin cita.', 409, 'cita_elegida');
    if (!c.hoy || (c.pid && d.pid && c.pid !== d.pid)) throw err('La cita elegida no es de hoy o es de otro paciente.', 409, 'cita_elegida');
    // fin-9a: la cita tiene cobertura de ARS; el POS cobraría el precio completo y además se le reclamaría a la ARS (dos veces)
    if (c.cob > 0) throw err('Esta cita tiene cobertura de ARS: cóbrala desde la Agenda, que cobra solo la parte del paciente.', 409, 'cita_ars');
    if (await uno(`SELECT 1 AS x FROM ventas.documentos WHERE cita_id = :c AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL`, { c: c.id }, t))
      throw err('La cita elegida ya tiene una factura.', 409, 'cita_elegida');
    await ej(`UPDATE agenda.citas SET estado = 'completada', medico_id = coalesce(:med, medico_id), venta_id = :doc, fecha_actualizacion = now() WHERE id = :c`,
      { med: medico ?? ls[0]?.med ?? null, doc: docId, c: c.id }, t);
    if (ls.length) await estudiosDeFactura(t, c.id, ls, medico); // ag-2b: la producción por médico sale de la factura (manda Ventas)
    return enlazar(t, docId, uid, c.id, c.pid ?? d.pid, false, `Cobrada en el POS · factura ${d.numero}`);
  }

  if (!ls.length || (!d.pid && !o.pos)) return null; // sin estudios, o factura de Ventas sin paciente
  const pac = d.pid ? await uno<{ n: string; a: string; ced: string; tel: string; mail: string }>(`SELECT coalesce(nombre, '') AS n, coalesce(apellido, '') AS a,
      coalesce(cedula, '') AS ced, coalesce(telefono, '') AS tel, coalesce(email, '') AS mail FROM clinico.pacientes WHERE id = :id`, { id: d.pid }, t) : null;
  const costo = r2(ls.reduce((a, l) => a + l.neto, 0)), origen = o.pos ? 'pos' : 'ventas';
  const nota = `${o.pos ? 'Venta del POS' : 'Factura'} ${d.numero}${pac ? '' : ' · consumidor final: se puede convertir en paciente desde esta cita'}`;
  const cid = (await uno<{ id: number }>(`INSERT INTO agenda.citas (nombre, paciente_nombre, paciente_apellido, estudio, item_id, costo_original, costo_final, email, telefono,
      cedula_pasaporte, medico_id, paciente_id, fecha, estado, origen, venta_id, notas, fecha_registro, hora_llegada, canal, creado_por)
    VALUES (:nombre, :pn, :pa, :est, :item, :costo, :costo, :mail, :tel, :ced, :med, :pid, :en::timestamptz, 'completada', :origen, :doc, :nota, now(), :en::timestamptz, :canal, :uid)
    RETURNING id::int AS id`, { nombre: pac ? `${pac.n} ${pac.a}`.trim() : d.cliente || 'Consumidor final', pn: pac?.n ?? (d.cliente || 'Consumidor final'), pa: pac?.a ?? '',
    est: ls.map((l) => s(l.desc)).join(', ').slice(0, 250), item: ls[0]!.item, costo, mail: pac?.mail || d.correo || null, tel: pac?.tel || d.tel || null,
    ced: pac?.ced || d.rnc || null, med: ls[0]!.med ?? medico, pid: d.pid, en: d.en, origen, doc: docId, nota, canal: o.pos ? 'pos' : 'admin', uid: uid || null }, t))!.id;
  await estudiosDeFactura(t, cid, ls, medico, false);
  return enlazar(t, docId, uid, cid, d.pid, true, `Creada al ${o.pos ? 'vender en el POS' : 'facturar'} · factura ${d.numero}`);
}

type LineaEstudio = { item: number | null; desc: string; neto: number; med: number | null; dur: number | null };
/** Los estudios de la cita = las líneas «Se agenda» de la factura, con su médico y su neto. En la cita elegida reemplaza los que tenía. */
async function estudiosDeFactura(t: Cliente, cid: number, ls: LineaEstudio[], medico: number | null, reemplazar = true) {
  if (reemplazar) {
    await ej(`UPDATE agenda.cita_estudios SET deleted_at = now() WHERE cita_id = :c AND deleted_at IS NULL`, { c: cid }, t);
    await ej(`UPDATE agenda.citas SET costo_final = :co, estudio = :e WHERE id = :c`,
      { co: r2(ls.reduce((a, l) => a + l.neto, 0)), e: ls.map((l) => s(l.desc)).join(', ').slice(0, 250), c: cid }, t);
  }
  for (const [k, l] of ls.entries())
    await ej(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, medico_id, duracion_minutos, orden, creado_en) VALUES (:c, :i, :e, :co, :m, :du, :o, now())`,
      { c: cid, i: l.item, e: s(l.desc).slice(0, 250), co: r2(l.neto), m: l.med ?? medico, du: l.dur, o: k }, t);
}

async function enlazar(t: Cliente, docId: number, uid: number, cid: number, pid: number | null, nueva: boolean, texto: string): Promise<CitaCreada> {
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, :a, 'completada', :t, now())`,
    { c: cid, u: uid, a: nueva ? 'crear_desde_venta' : 'cobrar', t: texto }, t);
  // El índice 055 (una factura vigente por cita) y citas_venta_uq (una cita por factura) impiden los dobles
  await ej(`UPDATE ventas.documentos SET cita_id = :c WHERE id = :id`, { c: cid, id: docId }, t);
  return { cita: cid, paciente: pid, nueva };
}
