import type { LoteArs } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, type Quien } from '../ventas/comun';
import { emitirVenta } from '../ventas/emitir';
import { guardarVenta } from '../ventas/guardar';

/**
 * fin-9c · reclamación a la ARS por lote (Carlos: por lote, con el detalle de cada paciente). Junta los reclamos «por reclamar»
 * de una ARS en un rango de fechas y emite UNA factura a la ARS con su NCF (crédito fiscal, o gubernamental si es pública),
 * por Ventas (NCF, e-CF a la DGII, numeración). La factura sale con `origen = 'ars'`: su asiento solo pasa «ARS por cobrar» a
 * Clientes por cobrar (el ingreso ya se registró al completar cada cita; Carlos, 27-nov). Las líneas se agrupan por estudio y
 * monto (una factura admite 100 líneas); el detalle por paciente es la relación del lote.
 */
const COLS = `l.id::int AS id, l.public_id::text AS "publicId", l.numero, l.ars_id::int AS ars_id, a.nombre AS ars, l.desde::text AS desde, l.hasta::text AS hasta, l.reclamos, l.monto::float AS monto,
  l.estado, l.pagado::float AS pagado, l.glosado::float AS glosado, l.documento_id::int AS documento_id, d.public_id::text AS "documentoPublicId", coalesce(d.numero, '') AS factura, coalesce(d.ncf, '') AS ncf, to_char(l.creado_en, 'YYYY-MM-DD') AS creado`;

export async function listarLotes(q: Quien, arsId = 0): Promise<LoteArs[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las reclamaciones.');
  return sel<LoteArs>(`SELECT ${COLS} FROM finanzas.ars_lotes l JOIN finanzas.ars a ON a.id = l.ars_id LEFT JOIN ventas.documentos d ON d.id = l.documento_id
    WHERE (:a = 0 OR l.ars_id = :a) ORDER BY l.id DESC LIMIT 200`, { a: arsId });
}

/** Lo que entraría en un lote (vista previa) o el detalle de un lote ya emitido: un renglón por paciente. */
export async function detalleLote(q: Quien, i: { lote?: number; ars?: number; desde?: string; hasta?: string }) {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las reclamaciones.');
  const w = i.lote ? 'r.lote_id = :lote' : `r.ars_id = :ars AND r.estado = 'por_reclamar' AND r.fecha_servicio BETWEEN :desde::date AND :hasta::date`;
  return sel<{ id: number; publicId: string; fecha: string; paciente: string; afiliado: string; autorizacion: string; estudio: string; monto: number; cita_id: number; glosa: number; glosa_motivo: string }>(`SELECT r.id::int AS id, r.public_id::text AS "publicId",
      r.glosa::float AS glosa, coalesce(r.glosa_motivo, '') AS glosa_motivo,
      r.fecha_servicio::text AS fecha, ci.nombre AS paciente, coalesce(r.afiliado, '') AS afiliado, coalesce(r.autorizacion, '') AS autorizacion, coalesce(ci.estudio, '') AS estudio,
      r.monto::float AS monto, r.cita_id::int AS cita_id
    FROM finanzas.ars_reclamos r JOIN agenda.citas ci ON ci.id = r.cita_id WHERE ${w} ORDER BY r.fecha_servicio, r.id`,
  { lote: i.lote ?? 0, ars: i.ars ?? 0, desde: i.desde ?? '1900-01-01', hasta: i.hasta ?? '1900-01-01' });
}

/** El contacto (cliente) de la ARS para facturarle: el suyo, o se crea con su RNC y su tipo de comprobante. */
async function contactoDe(arsId: number, uid: number) {
  const a = (await uno<{ nombre: string; rnc: string | null; publica: boolean; contacto: number | null; tel: string | null; correo: string | null }>(`SELECT nombre, rnc, publica,
      contacto_id::int AS contacto, telefono AS tel, correo FROM finanzas.ars WHERE id = :a AND deleted_at IS NULL`, { a: arsId }))!;
  if (!a.rnc) throw err(`Falta el RNC de ${a.nombre}: complétalo en Seguros (ARS) antes de facturarle.`, 422, 'validacion');
  if (a.contacto && (await uno('SELECT 1 AS x FROM finanzas.contactos WHERE id = :c AND deleted_at IS NULL', { c: a.contacto }))) return { id: a.contacto, ...a };
  const ya = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.contactos WHERE deleted_at IS NULL AND (rnc = :r OR lower(nombre) = lower(:n)) ORDER BY id LIMIT 1`, { r: a.rnc, n: a.nombre });
  const id = ya?.id ?? (await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, persona, nombre, rnc, telefono, correo, tipo_ncf, dias_credito, creado_por)
      VALUES ('cliente', 'juridica', :n, :r, :t, :c, :ncf, 30, :u) RETURNING id::int AS id`, { n: a.nombre, r: a.rnc, t: a.tel, c: a.correo, ncf: a.publica ? 'B15' : 'B01', u: uid }))!.id;
  await ej('UPDATE finanzas.ars SET contacto_id = :c WHERE id = :a', { c: id, a: arsId });
  return { id, ...a };
}

export async function crearLote(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar a la ARS.');
  const ars = Number(i.ars_id) || 0, desde = String(i.desde ?? ''), hasta = String(i.hasta ?? '');
  if (!ars || !/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta) || hasta < desde) throw err('Elige la ARS y el rango de fechas.', 422, 'validacion');
  const filas = await detalleLote(q, { ars, desde, hasta });
  if (!filas.length) throw err('No hay reclamos por reclamar de esa ARS en esas fechas.', 409, 'vacio');
  const cli = await contactoDe(ars, q.uid);
  // Líneas por estudio y monto (cantidad × monto); el detalle por paciente va en la relación del lote
  const grupos = new Map<string, { descripcion: string; precio: number; cantidad: number }>();
  for (const f of filas) { const k = `${f.estudio}|${f.monto}`, g = grupos.get(k); if (g) g.cantidad++; else grupos.set(k, { descripcion: `Cobertura ARS · ${f.estudio || 'Servicio'}`.slice(0, 300), precio: f.monto, cantidad: 1 }); }
  if (grupos.size > 100) throw err('El lote tiene más de 100 estudios distintos: divídelo en rangos más cortos.', 422, 'validacion');
  const n = Number((await uno<{ n: number }>("SELECT count(*)::int + 1 AS n FROM finanzas.ars_lotes"))!.n), numero = `LOTE-${hasta.slice(0, 4)}-${String(n).padStart(5, '0')}`;
  const g = await guardarVenta(q, { tipo: 'factura', cliente: { tipo: 'contacto', id: cli.id, nombre: cli.nombre, rnc: cli.rnc, correo: cli.correo, telefono: cli.tel },
    lineas: [...grupos.values()].map((x) => ({ ...x, impuesto_tasa: 0 })), notas: `Reclamación ${numero} · servicios del ${desde} al ${hasta} · ${filas.length} paciente(s)` }, p);
  await ej(`UPDATE ventas.documentos SET origen = 'ars' WHERE id = :id`, { id: g.id });
  const lote = await tx(async (c) => {
    const id = (await uno<{ id: number }>(`INSERT INTO finanzas.ars_lotes (numero, ars_id, desde, hasta, documento_id, reclamos, monto, creado_por)
        VALUES (:num, :a, :d::date, :h::date, :doc, :n, :m, :u) RETURNING id::int AS id`, { num: numero, a: ars, d: desde, h: hasta, doc: g.id, n: filas.length, m: filas.reduce((s, f) => s + f.monto, 0), u: q.uid }, c))!.id;
    const ok = await ej(`UPDATE finanzas.ars_reclamos SET estado = 'reclamado', lote_id = :l WHERE id IN (:ids) AND estado = 'por_reclamar'`, { l: id, ids: filas.map((f) => f.id) }, c);
    if (Number(ok) !== filas.length) throw err('Otro usuario cambió estos reclamos mientras tanto: vuelve a intentarlo.', 409, 'conflicto');
    return id;
  });
  let e: { numero?: string; ncf?: string };
  try { e = await emitirVenta(q, g.id, p, undefined, { sinLimite: true }); } catch (x) { // el reclamo a la ARS no se frena por el límite
    // Nada a medias: si la factura no se pudo emitir, los reclamos vuelven a «por reclamar» y el lote y el borrador se quitan
    await tx(async (c) => {
      await ej(`UPDATE finanzas.ars_reclamos SET estado = 'por_reclamar', lote_id = NULL WHERE lote_id = :l`, { l: lote }, c);
      await ej('DELETE FROM finanzas.ars_lotes WHERE id = :l', { l: lote }, c);
      await ej(`UPDATE ventas.documentos SET deleted_at = now(), deleted_by = :u WHERE id = :id AND estado = 'borrador'`, { id: g.id, u: q.uid }, c);
    });
    throw x;
  }
  await registrarLog(q.uid, 'lote_ars', 'finanzas', `Lote ${numero} a ${cli.nombre}: ${filas.length} reclamos, factura ${e.numero ?? g.id}`, p, { referencia: lote });
  return { id: lote, numero, documento_id: g.id, mensaje: `Lote ${numero} emitido: factura ${e.numero ?? ''}${e.ncf ? ` con NCF ${e.ncf}` : ''} por ${filas.length} reclamo(s).` };
}
