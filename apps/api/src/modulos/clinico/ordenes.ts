import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { err } from '../ventas/comun';
import { registroDeOrden, type Registro } from './registro';
import { adoptarOrden } from './sinFactura';

/**
 * fin-13b · Factura primero (docs/auditoria/flujo-6-clinico.md §9, decisiones D2–D5 de Carlos del 7-dic).
 * La orden clínica nace de la línea de la factura emitida (una por unidad, D5) o, si la ARS cubre todo, del reclamo (D4).
 * Cada orden trae su registro: el estudio PACS o la evaluación con su `orden_id`. Todo va apagado mientras
 * `fin13_desde` esté vacío o en el futuro: entonces la Agenda sigue como antes (pacsDesdeCita y evaluacionDesdeCita).
 */
export const SERVICIO_SQL = `coalesce(i.servicio_clinico, sc.servicio_clinico, 'ninguno')`;

/** fin-13 está activo desde la fecha de `fin13_desde` (vacía o inválida = apagado). */
export async function fin13Activo(): Promise<boolean> {
  const d = (await cfgTexto('fin13_desde', '')).trim();
  if (!d) return false;
  try { return !!(await uno<{ a: boolean }>(`SELECT :d::timestamptz <= now() AS a`, { d }))?.a; }
  catch { return false; }
}

export interface OrdenesCreadas { ordenes: number; registros: Registro[] }
const vacio = (): OrdenesCreadas => ({ ordenes: 0, registros: [] });

/** Las líneas sin `cita_estudio_id` (Ventas, POS, borradores viejos) se enlazan al estudio libre de su cita con el mismo ítem. */
async function enlazarEstudios(t: Cliente, docId: number, citaId: number) {
  const ls = await sel<{ id: number; item: number }>(`SELECT id::int AS id, item_id::int AS item FROM ventas.lineas
    WHERE documento_id = :d AND cita_estudio_id IS NULL AND item_id IS NOT NULL ORDER BY orden, id`, { d: docId }, t);
  for (const l of ls)
    await ej(`UPDATE ventas.lineas SET cita_estudio_id = (SELECT ce.id FROM agenda.cita_estudios ce WHERE ce.cita_id = :c AND ce.item_id = :i AND ce.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM ventas.lineas x WHERE x.documento_id = :d AND x.cita_estudio_id = ce.id) ORDER BY ce.orden, ce.id LIMIT 1) WHERE id = :l`,
    { c: citaId, i: l.item, d: docId, l: l.id }, t);
}

/**
 * Dentro de la transacción de `emitirVenta` (I1, I9): si algo falla, la factura no se emite. Idempotente (índice
 * `ordenes_linea_uq`): se puede volver a llamar al vincular el paciente o al completar la cita.
 */
export async function ordenesDeFactura(t: Cliente, docId: number, uid: number): Promise<OrdenesCreadas> {
  if (!(await fin13Activo())) return vacio();
  const d = await uno<{ pid: number | null; cita: number | null }>(`SELECT coalesce(d.paciente_atendido_id, d.paciente_id, k.paciente_id, ci.paciente_id)::int AS pid,
      d.cita_id::int AS cita FROM ventas.documentos d LEFT JOIN finanzas.contactos k ON k.id = d.contacto_id LEFT JOIN agenda.citas ci ON ci.id = d.cita_id
    WHERE d.id = :id AND d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada') AND d.deleted_at IS NULL`, { id: docId }, t);
  if (!d?.pid) return vacio(); // sin paciente (consumidor final): nacen cuando se vincula su ficha a la cita
  if (d.cita) await enlazarEstudios(t, docId, d.cita);
  const ls = await sel<{ id: number; item: number; servicio: string; cant: number; ce: number | null; med: number | null }>(`SELECT l.id::int AS id, l.item_id::int AS item,
      ${SERVICIO_SQL} AS servicio, greatest(1, ceil(l.cantidad))::int AS cant, l.cita_estudio_id::int AS ce, l.medico_id::int AS med
    FROM ventas.lineas l JOIN finanzas.items i ON i.id = l.item_id LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
    WHERE l.documento_id = :id AND ${SERVICIO_SQL} <> 'ninguno' ORDER BY l.orden, l.id`, { id: docId }, t);
  const r = vacio();
  for (const l of ls) {
    // El estudio que ya tiene su orden de la ARS (cubierto al 100 %) no se duplica
    if (l.ce && (await uno(`SELECT 1 AS x FROM clinico.ordenes WHERE cita_estudio_id = :ce AND origen = 'ars' AND estado <> 'anulada'`, { ce: l.ce }, t))) continue;
    for (let unidad = 1; unidad <= Math.min(l.cant, 50); unidad++) {
      // 13e: la urgencia atendida sin factura se queda con su orden (y su estudio o evaluación): solo pasa a esta línea
      if (await adoptarOrden(t, { pid: d.pid, doc: docId, linea: l.id, unidad, item: l.item, ce: unidad === 1 ? l.ce : null })) { r.ordenes++; continue; }
      const o = await uno<{ id: number }>(`INSERT INTO clinico.ordenes (servicio, origen, paciente_id, cita_id, cita_estudio_id, item_id, factura_id, factura_linea_id, unidad, creado_por)
        VALUES (:s, 'factura', :p, :c, :ce, :i, :f, :l, :u, :uid)
        ON CONFLICT (factura_linea_id, unidad) WHERE factura_linea_id IS NOT NULL AND estado <> 'anulada' DO NOTHING RETURNING id::int AS id`,
      { s: l.servicio, p: d.pid, c: d.cita, ce: unidad === 1 ? l.ce : null, i: l.item, f: docId, l: l.id, u: unidad, uid: uid || null }, t);
      if (!o) continue;
      r.ordenes++;
      const reg = await registroDeOrden(t, { id: o.id, servicio: l.servicio, paciente: d.pid, cita: d.cita, item: l.item, ce: unidad === 1 ? l.ce : null, medico: l.med, uid });
      if (reg) r.registros.push(reg);
    }
  }
  return r;
}

/** D4 · ARS al 100 %: la cita completada con su reclamo vigente y sin nada que pague el paciente deja una orden por estudio. */
export async function ordenesDeArs(t: Cliente, citaId: number, uid: number): Promise<OrdenesCreadas> {
  if (!(await fin13Activo())) return vacio();
  const c = await uno<{ pid: number | null; rec: number | null; med: number | null }>(`SELECT ci.paciente_id::int AS pid, ci.medico_id::int AS med,
      (SELECT r.id::int FROM finanzas.ars_reclamos r WHERE r.cita_id = ci.id AND r.estado <> 'anulado' ORDER BY r.id DESC LIMIT 1) AS rec
    FROM agenda.citas ci WHERE ci.id = :c AND ci.deleted_at IS NULL AND ci.estado = 'completada' AND ci.ars_id IS NOT NULL
      AND coalesce(ci.cobertura, 0) > 0 AND coalesce(ci.costo_final, 0) <= 0`, { c: citaId }, t);
  if (!c?.pid || !c.rec) return vacio();
  const es = await sel<{ ce: number; item: number; servicio: string; med: number | null }>(`SELECT ce.id::int AS ce, ce.item_id::int AS item, ${SERVICIO_SQL} AS servicio,
      ce.medico_id::int AS med FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
    WHERE ce.cita_id = :c AND ce.deleted_at IS NULL AND ${SERVICIO_SQL} <> 'ninguno'
      AND NOT EXISTS (SELECT 1 FROM clinico.ordenes o WHERE o.cita_estudio_id = ce.id AND o.estado <> 'anulada') ORDER BY ce.orden, ce.id`, { c: citaId }, t);
  const r = vacio();
  for (const e of es) {
    const o = await uno<{ id: number }>(`INSERT INTO clinico.ordenes (servicio, origen, paciente_id, cita_id, cita_estudio_id, item_id, ars_reclamo_id, creado_por)
      VALUES (:s, 'ars', :p, :c, :ce, :i, :rec, :uid) ON CONFLICT (cita_estudio_id) WHERE origen = 'ars' AND estado <> 'anulada' DO NOTHING RETURNING id::int AS id`,
    { s: e.servicio, p: c.pid, c: citaId, ce: e.ce, i: e.item, rec: c.rec, uid: uid || null }, t);
    if (!o) continue;
    r.ordenes++;
    const reg = await registroDeOrden(t, { id: o.id, servicio: e.servicio, paciente: c.pid, cita: citaId, item: e.item, ce: e.ce, medico: e.med ?? c.med, uid });
    if (reg) r.registros.push(reg);
  }
  return r;
}

/** Al completar la cita o vincular su paciente: las órdenes de su factura vigente (o de la ARS al 100 %), si faltaban. */
export async function ordenesDeCita(citaId: number, uid: number): Promise<OrdenesCreadas> {
  if (!(await fin13Activo())) return vacio();
  return tx(async (t) => {
    const f = await uno<{ id: number }>(`SELECT id::int AS id FROM ventas.documentos WHERE cita_id = :c AND tipo = 'factura' AND estado NOT IN ('borrador', 'anulada')
      AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { c: citaId }, t);
    return f ? ordenesDeFactura(t, f.id, uid) : ordenesDeArs(t, citaId, uid);
  });
}

/**
 * D2 · Con fin-13, la cita con un servicio clínico no se completa ni se cobra sin su factura emitida. Pasa si ya la tiene o
 * si la ARS cubre todo (D4). Las urgencias sin factura pasan con su permiso y motivo (13e, `sinFactura.ts`).
 */
export async function exigirFacturaPrimero(citaId: number, c?: Cliente) {
  if (!(await fin13Activo())) return;
  const x = await uno<{ servicios: string | null; fac: boolean; ars100: boolean }>(`SELECT
      (SELECT string_agg(DISTINCT coalesce(nullif(btrim(ce.estudio), ''), i.nombre), ', ') FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id
         LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL AND ${SERVICIO_SQL} <> 'ninguno') AS servicios,
      EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = ci.id AND d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada') AND d.deleted_at IS NULL) AS fac,
      (ci.ars_id IS NOT NULL AND coalesce(ci.cobertura, 0) > 0 AND coalesce(ci.costo_final, 0) <= 0) AS ars100
    FROM agenda.citas ci WHERE ci.id = :id AND ci.deleted_at IS NULL`, { id: citaId }, c);
  if (!x?.servicios || x.fac || x.ars100) return;
  throw err(`Factura primero: ${x.servicios.slice(0, 120)} se atiende con su factura emitida. Cobra la cita con «Emitir factura» marcado.`, 409, 'factura_primero');
}
