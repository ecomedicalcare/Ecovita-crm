import { ncfGastoValido, type CxP, type Gasto, type PaginaGastos, type VistaGastos } from '@ecovita/shared';
import { ej, num, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { periodoDe } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, r2, s, type Quien } from './comun';
import { leerGasto, sincronizarGasto } from './gastoContab';

/**
 * Gastos (fin-7b) = entidad «Gasto» de la Contabilidad del CRM: lista por vista con el pulso (por pagar, vencido, pagado
 * del mes), crear y editar con las mismas validaciones (NCF B+10 / E+12, RNC 9 u 11, NCF repetido, período cerrado),
 * anular, papelera y restaurar; el pago se contabiliza solo (gastoContab.ts). Y las cuentas por pagar por antigüedad.
 */
const POR = 25;
const VISTA: Record<VistaGastos, string> = {
  pendientes: `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') <> 'eliminado' AND g.estado = 'pendiente'`,
  pagados: `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') <> 'eliminado' AND g.estado = 'pagado'`,
  anulados: `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') <> 'eliminado' AND g.estado = 'anulado'`,
  todos: `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') <> 'eliminado'`,
  papelera: `(g.deleted_at IS NOT NULL OR g.estatus = 'eliminado')`,
};
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const FILA = `g.id::int AS id, coalesce(nullif(g.numero, ''), 'G-' || lpad(coalesce(g.numero_secuencial, g.id)::text, 5, '0')) AS numero, g.fecha::text AS fecha, g.fecha_vencimiento::text AS vence,
  coalesce(g.proveedor, '') AS proveedor, coalesce(g.rnc, '') AS rnc, coalesce(g.ncf, '') AS ncf, g.concepto_id::int AS concepto_id,
  coalesce((SELECT c.nombre FROM contabilidad.conceptos c WHERE c.id = g.concepto_id), '') AS concepto, g.centro_costo_id::int AS centro_costo_id,
  coalesce(g.monto, 0)::float AS monto, coalesce(g.itbis_monto, 0)::float AS itbis, coalesce(g.total, 0)::float AS total, g.cuenta_id::int AS cuenta_id,
  coalesce(g.estado, 'pendiente') AS estado, coalesce(g.estatus, 'activo') = 'activo' AND g.deleted_at IS NULL AS activo,
  CASE WHEN g.pago_origen_tipo IS NOT NULL THEN g.pago_origen_tipo || ':' || g.pago_origen_id ELSE '' END AS pago_origen,
  coalesce(CASE g.pago_origen_tipo WHEN 'caja' THEN (SELECT nombre FROM contabilidad.caja_chica WHERE id = g.pago_origen_id)
    WHEN 'banco' THEN (SELECT nombre_banco || ' · ' || right(numero_cuenta, 4) FROM contabilidad.bancos WHERE id = g.pago_origen_id) END, '') AS origen_nombre,
  g.tipo_pago_id::int AS tipo_pago_id, coalesce(g.descripcion, '') AS descripcion, coalesce((SELECT a.numero FROM contabilidad.asientos a WHERE a.id = g.asiento_id), '') AS asiento,
  (g.estado = 'pendiente' AND coalesce(g.fecha_vencimiento, g.fecha) < ${HOY}) AS vencido,
  CASE WHEN g.estado = 'pendiente' THEN (${HOY} - coalesce(g.fecha_vencimiento, g.fecha))::int END AS dias,
  coalesce(nullif(g.comprobante, ''), g.comprobante_path) IS NOT NULL AS foto`;

export async function listarGastos(q: Quien, sp: URLSearchParams): Promise<PaginaGastos> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver los gastos.');
  const v = (Object.keys(VISTA) as VistaGastos[]).includes(sp.get('vista') as VistaGastos) ? sp.get('vista') as VistaGastos : 'pendientes';
  const t = (sp.get('q') ?? '').trim().slice(0, 80), page = Math.max(1, Number(sp.get('p')) || 1);
  const busca = t ? `AND sistema.sin_tildes(coalesce(g.proveedor, '') || ' ' || coalesce(g.ncf, '') || ' ' || coalesce(g.rnc, '') || ' ' || coalesce(g.descripcion, '') || ' ' || coalesce(g.numero, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%'` : '';
  const w = `FROM contabilidad.gastos g WHERE ${VISTA[v]} ${busca}`;
  const total = await num(`SELECT count(*) ${w}`, { t });
  const items = await sel<Gasto>(`SELECT ${FILA} ${w} ORDER BY ${v === 'pendientes' ? 'coalesce(g.fecha_vencimiento, g.fecha), g.id' : 'g.fecha DESC, g.id DESC'} LIMIT ${POR} OFFSET :o`, { t, o: (page - 1) * POR });
  const cuenta = await sel<{ k: VistaGastos; n: number }>((Object.entries(VISTA) as [VistaGastos, string][]).map(([k, x]) => `SELECT '${k}' AS k, count(*)::int AS n FROM contabilidad.gastos g WHERE ${x}`).join(' UNION ALL '));
  const mes = `date_trunc('month', ${HOY})`;
  const p = await uno<PaginaGastos['pulso']>(`SELECT coalesce(sum(total) FILTER (WHERE estado = 'pendiente'), 0)::float AS "porPagar",
      coalesce(sum(total) FILTER (WHERE estado = 'pendiente' AND coalesce(fecha_vencimiento, fecha) < ${HOY}), 0)::float AS vencido,
      coalesce(sum(total) FILTER (WHERE estado = 'pagado' AND fecha >= ${mes}), 0)::float AS "pagadoMes", count(*) FILTER (WHERE estado <> 'anulado' AND fecha >= ${mes})::int AS "gastosMes"
    FROM contabilidad.gastos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / POR)), vistas: Object.fromEntries(cuenta.map((x) => [x.k, x.n])) as Record<VistaGastos, number>, pulso: p! };
}

export async function guardarGasto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_contabilidad' : 'puede_crear_contabilidad', 'No tienes permiso para guardar gastos.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : '', vence = /^\d{4}-\d{2}-\d{2}$/.test(s(i.vence)) ? s(i.vence) : null;
  const ncf = s(i.ncf).replace(/\s+/g, '').toUpperCase() || null, rnc = s(i.rnc).replace(/\D/g, '') || null;
  const monto = r2(Math.max(0, Number(i.monto) || 0)), itbis = r2(Math.max(0, Number(i.itbis) || 0)), total = r2(monto + itbis);
  const estado = ['pendiente', 'pagado', 'anulado'].includes(s(i.estado)) ? s(i.estado) : 'pendiente';
  const [ot, oi] = /^(caja|banco):\d+$/.test(s(i.pago_origen)) ? s(i.pago_origen).split(':') : [null, null];
  if (!fecha) throw err('La fecha no es válida.');
  if (!(monto > 0)) throw err('Escribe el monto del gasto.');
  if (ncf && !ncfGastoValido(ncf)) throw err('El NCF no es válido: debe ser B + 10 dígitos (ej. B0100000001) o E + 12 dígitos (e-CF).');
  if (rnc && ![9, 11].includes(rnc.length)) throw err('El RNC debe tener 9 dígitos (u 11 si es una cédula).');
  if (estado === 'pagado' && !ot) throw err('Elige de dónde salió el dinero (caja chica o banco) para marcarlo como pagado.');
  if (ncf && !i.confirmar_duplicado) {
    const dup = await uno<{ id: number; fecha: string; total: number }>(`SELECT id::int AS id, fecha::text AS fecha, total::float AS total FROM contabilidad.gastos WHERE ncf = :ncf AND id <> :id
      AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND coalesce(estado, '') <> 'anulado' AND (:rnc::text IS NULL OR coalesce(rnc, '') IN ('', :rnc)) LIMIT 1`, { ncf, id, rnc });
    if (dup) throw err(`Ese NCF ya está registrado en el gasto #${dup.id} del ${dup.fecha} (${dinero(dup.total)}). Si de verdad es otro, marca «Guardar aunque se repita».`, 409, 'duplicado');
  }
  const per = await periodoDe(fecha);
  const v = { fecha, vence, prov: s(i.proveedor).trim().slice(0, 200) || null, rnc, ncf, con: Number(i.concepto_id) || null, cc: Number(i.centro_costo_id) || null, monto, itbis, total,
    cta: Number(i.cuenta_id) || null, estado, ot, oi: Number(oi) || null, tp: Number(i.tipo_pago_id) || null, desc: s(i.descripcion).trim().slice(0, 1000) || null, u: q.uid, id };
  const r = await tx(async (c) => {
    let antes: Record<string, unknown> | null = null, gid = id;
    if (id) {
      antes = (await leerGasto(c, id, true)) ?? null;
      if (!antes || antes.deleted_at) throw err('Ese gasto ya no existe.', 404, 'no_encontrado');
      if (per.cerrado && String(antes.f) !== fecha) throw err(`El período ${per.nombre} está cerrado: no se puede mover un gasto a esa fecha.`);
      if (antes.asiento_id && String(antes.f) !== fecha && (await periodoDe(String(antes.f), c)).cerrado) throw err('Este gasto ya está contabilizado en un período cerrado: no se le puede cambiar la fecha.');
      await ej(`UPDATE contabilidad.gastos SET fecha = :fecha, fecha_vencimiento = :vence, proveedor = :prov, rnc = :rnc, ncf = :ncf, concepto_id = :con, centro_costo_id = :cc, monto = :monto,
          itbis_monto = :itbis, total = :total, cuenta_id = :cta, estado = :estado, pago_origen_tipo = :ot, pago_origen_id = :oi, tipo_pago_id = :tp, descripcion = :desc WHERE id = :id`, v, c);
    } else {
      if (per.cerrado) throw err(`El período ${per.nombre} está cerrado: cambia la fecha del gasto o reabre el período.`);
      gid = (await uno<{ id: number }>(`INSERT INTO contabilidad.gastos (fecha, fecha_vencimiento, proveedor, rnc, ncf, concepto_id, centro_costo_id, monto, itbis_monto, total, cuenta_id, estado,
          pago_origen_tipo, pago_origen_id, tipo_pago_id, descripcion, creado_por, estatus, creado_en, origen_captura, numero_secuencial)
        VALUES (:fecha, :vence, :prov, :rnc, :ncf, :con, :cc, :monto, :itbis, :total, :cta, :estado, :ot, :oi, :tp, :desc, :u, 'activo', now(), 'ecognia',
          (SELECT coalesce(max(numero_secuencial), 0) + 1 FROM contabilidad.gastos)) RETURNING id::int AS id`, v, c))!.id;
    }
    return { gid, aviso: await sincronizarGasto(c, gid, q.uid, antes) };
  });
  await registrarLog(q.uid, id ? 'editar_gasto' : 'crear_gasto', 'tesoreria', `${id ? 'Editó' : 'Registró'} el gasto #${r.gid}${v.prov ? ` (${v.prov})` : ''} por ${dinero(total)}${r.aviso ? ` · ${r.aviso}` : ''}`, p, { referencia: r.gid });
  return { id: r.gid, mensaje: `${id ? 'Gasto actualizado.' : 'Gasto registrado.'}${r.aviso ? ` ${r.aviso}` : ''}` };
}

/** anular | eliminar (papelera) | restaurar. */
export async function accionGasto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso.');
  const id = Number(i.id) || 0, a = s(i.accion);
  const r = await tx(async (c) => {
    const antes = await leerGasto(c, id, true);
    if (!antes) throw err('Ese gasto ya no existe.', 404, 'no_encontrado');
    if (a === 'anular') await ej(`UPDATE contabilidad.gastos SET estado = 'anulado' WHERE id = :id`, { id }, c);
    else if (a === 'eliminar') await ej(`UPDATE contabilidad.gastos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }, c);
    else if (a === 'restaurar') await ej(`UPDATE contabilidad.gastos SET deleted_at = NULL, deleted_by = NULL, estatus = 'activo' WHERE id = :id`, { id }, c);
    else throw err('Acción no reconocida.');
    return sincronizarGasto(c, id, q.uid, antes ?? null);
  });
  const msg = a === 'anular' ? 'Gasto anulado.' : a === 'eliminar' ? 'Gasto enviado a la papelera.' : 'Gasto restaurado.';
  await registrarLog(q.uid, `${a}_gasto`, 'tesoreria', `${msg} #${id}${r ? ` · ${r}` : ''}`, p, { referencia: id });
  return { mensaje: `${msg}${r ? ` ${r}` : ''}` };
}

/** Cuentas por pagar (reporte_cxp del CRM): gastos pendientes y saldos de facturas de compra (fin-7c1) por antigüedad desde el vencimiento (o la fecha). */
export async function cuentasPorPagar(q: Quien, corte0: string | null): Promise<CxP> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(corte0 ?? '') ? corte0! : new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  const f = await sel<{ proveedor: string; total: number; dias: number }>(`SELECT coalesce(nullif(btrim(g.proveedor), ''), '(Sin proveedor)') AS proveedor, g.total::float AS total,
      (:corte::date - coalesce(g.fecha_vencimiento, g.fecha))::int AS dias FROM contabilidad.gastos g
    WHERE g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo' AND g.estado = 'pendiente' AND g.fecha <= :corte::date
    UNION ALL SELECT f.proveedor, (f.a_pagar - f.pagado)::float, (:corte::date - coalesce(f.vence, f.fecha))::int FROM compras.facturas f
    WHERE f.deleted_at IS NULL AND f.estado IN ('pendiente', 'parcial') AND f.fecha <= :corte::date LIMIT 5000`, { corte });
  const tramos: CxP['tramos'] = { por_vencer: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0 }, prov = new Map<string, CxP['proveedores'][number]>();
  for (const x of f) {
    const k = x.dias < 0 ? 'por_vencer' : x.dias <= 30 ? 'd0_30' : x.dias <= 60 ? 'd31_60' : x.dias <= 90 ? 'd61_90' : 'd90';
    tramos[k] = r2(tramos[k] + x.total);
    const pr = prov.get(x.proveedor) ?? { proveedor: x.proveedor, n: 0, total: 0, por_vencer: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0 };
    pr.n++; pr.total = r2(pr.total + x.total); pr[k] = r2(pr[k] + x.total); prov.set(x.proveedor, pr);
  }
  return { corte, total: r2(Object.values(tramos).reduce((a, b) => a + b, 0)), tramos, proveedores: [...prov.values()].sort((a, b) => b.total - a.total) };
}
