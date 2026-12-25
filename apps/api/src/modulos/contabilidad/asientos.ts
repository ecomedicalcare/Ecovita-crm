import { origenAsiento, type AsientoCtb, type AsientoDetCtb, type LineaAsientoCtb, type PaginaAsientos } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { err, exigir, s, type Quien } from '../tesoreria/comun';

/**
 * Libro diario (fin-8a; asiento_get_lista / asiento_get_uno del CRM): asientos por fechas, diario, estado, origen
 * (manual o automático) y texto, con los totales; el detalle trae sus líneas, el período y de dónde salió (con el enlace
 * a su origen y cómo se deshace si es automático).
 */
const POR = 30;
export const FILA_AS = `a.id::int AS id, a.public_id::text AS "publicId", coalesce(a.numero, '') AS numero, a.fecha::text AS fecha, a.diario_id::int AS diario_id,
  coalesce((SELECT coalesce(nullif(codigo, ''), '') || ' · ' || nombre FROM contabilidad.diarios WHERE id = a.diario_id), '') AS diario,
  coalesce(a.referencia, '') AS referencia, coalesce(a.descripcion, '') AS descripcion, coalesce(a.total_debe, 0)::float AS total, coalesce(a.estado, 'borrador') AS estado,
  (SELECT count(*)::int FROM contabilidad.asientos_detalle d WHERE d.asiento_id = a.id AND d.deleted_at IS NULL) AS lineas,
  coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = a.creado_por), '') AS por,
  coalesce((SELECT nombre FROM contabilidad.conceptos WHERE id = a.concepto_id), '') AS concepto, coalesce((SELECT nombre FROM contabilidad.centros_costo WHERE id = a.centro_costo_id), '') AS centro`;
const AUTO = `a.referencia ~* '^(cita|gasto|compra|pago_compra|mov|venta|cobro|cierre|reversa|trf):'`;
const fecha = (v: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v : null);

export async function listarAsientos(q: Quien, sp: URLSearchParams): Promise<PaginaAsientos> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const desde = fecha(sp.get('desde')), hasta = fecha(sp.get('hasta')), diario = Number(sp.get('diario')) || 0, est = s(sp.get('estado')), org = s(sp.get('origen'));
  const t = s(sp.get('q')).trim().slice(0, 80), cuenta = Number(sp.get('cuenta')) || 0, page = Math.max(1, Number(sp.get('p')) || 1);
  const w = [`a.deleted_at IS NULL`];
  if (desde) w.push(`a.fecha >= :desde::date`);
  if (hasta) w.push(`a.fecha <= :hasta::date`);
  if (diario) w.push(`a.diario_id = :diario`);
  if (['borrador', 'confirmado', 'cancelado'].includes(est)) w.push(`a.estado = :est`);
  if (org === 'manual') w.push(`NOT (${AUTO})`); else if (org === 'auto') w.push(AUTO);
  if (cuenta) w.push(`EXISTS (SELECT 1 FROM contabilidad.asientos_detalle d WHERE d.asiento_id = a.id AND d.cuenta_id = :cuenta AND d.deleted_at IS NULL)`);
  if (t) w.push(`sistema.sin_tildes(coalesce(a.numero, '') || ' ' || coalesce(a.descripcion, '') || ' ' || coalesce(a.referencia, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%'`);
  const where = `FROM contabilidad.asientos a WHERE ${w.join(' AND ')}`, v = { desde, hasta, diario, est, cuenta, t };
  const total = await num(`SELECT count(*) ${where}`, v);
  const items = await sel<AsientoCtb & { origen: string }>(`SELECT ${FILA_AS}, '' AS origen ${where} ORDER BY a.fecha DESC, a.id DESC LIMIT ${POR} OFFSET :o`, { ...v, o: (page - 1) * POR });
  for (const x of items) x.origen = origenAsiento(x.referencia)?.[1] ?? 'Manual';
  const tot = await uno<{ debe: number; borradores: number }>(`SELECT coalesce(sum(a.total_debe) FILTER (WHERE a.estado = 'confirmado'), 0)::float AS debe,
    count(*) FILTER (WHERE a.estado = 'borrador')::int AS borradores ${where}`, v);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / POR)), totales: tot! };
}

/** Enlace al documento que originó un asiento automático. */
function rutaDe(ref: string): string | null {
  const [p, id] = ref.split(':');
  if (!id || !/^\d+$/.test(id)) return null;
  return ({ cita: `/agenda?cita=${id}`, gasto: `/tesoreria?tab=gastos&vg=todos&qg=${id}`, compra: `/compras?ver=${id}`, venta: `/ventas/${id}`, reversa: `/contabilidad?tab=asientos&ver=${id}` } as Record<string, string>)[p!] ?? null;
}

export async function leerAsiento(q: Quien, id: number): Promise<AsientoDetCtb> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const a = await uno<AsientoDetCtb>(`SELECT ${FILA_AS}, '' AS origen, a.concepto_id::int AS concepto_id, a.centro_costo_id::int AS centro_costo_id,
      coalesce((SELECT nombre FROM contabilidad.periodos_contables WHERE id = a.periodo_contable_id), '') AS periodo
    FROM contabilidad.asientos a WHERE a.id = :id AND a.deleted_at IS NULL`, { id });
  if (!a) throw err('Ese asiento no existe.', 404, 'no_encontrado');
  a.detalle = await sel<LineaAsientoCtb>(`SELECT d.id::int AS id, d.cuenta_id::int AS cuenta_id, coalesce(c.codigo, '') || ' — ' || coalesce(c.nombre, '(cuenta borrada)') AS cuenta,
      coalesce(d.descripcion, '') AS descripcion, coalesce(d.debe, 0)::float AS debe, coalesce(d.haber, 0)::float AS haber, d.centro_costo_id::int AS centro_costo_id
    FROM contabilidad.asientos_detalle d LEFT JOIN contabilidad.cuentas c ON c.id = d.cuenta_id WHERE d.asiento_id = :id AND d.deleted_at IS NULL ORDER BY d.orden, d.id`, { id });
  const o = origenAsiento(a.referencia);
  a.origen = o?.[1] ?? 'Manual'; a.deshacer = o?.[2] ?? ''; a.ruta = rutaDe(a.referencia);
  return a;
}
