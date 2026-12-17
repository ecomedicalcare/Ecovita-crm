import { calcularCompra, ncfGastoValido, type FacturaCompra, type PaginaCompras, type PagoCompra, type VistaCompras } from '@ecovita/shared';
import { num, sel, tx, uno, ej, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgTexto } from '../acceso/config';
import { periodoDe } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, r2, s, type Quien } from '../tesoreria/comun';
import { asentarFactura, desasentarFactura } from './contab';

/**
 * Facturas de proveedor (fin-7c1): lista por vista con su pulso, detalle con pagos, registrar / editar con las reglas
 * fiscales (NCF B+10 / E+12 y repetido por proveedor, RNC 9/11, período cerrado) y anular (sin pagos vigentes).
 * Permisos de la Contabilidad del CRM: ver «Ver contabilidad», registrar «Registrar movimientos», editar/anular «Editar».
 */
const POR = 25, HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const VIVA = `f.deleted_at IS NULL`;
const VISTA: Record<VistaCompras, string> = {
  por_pagar: `${VIVA} AND f.estado IN ('pendiente', 'parcial')`, pagadas: `${VIVA} AND f.estado = 'pagada'`, todas: `${VIVA} AND f.estado <> 'anulada'`, anuladas: `${VIVA} AND f.estado = 'anulada'`,
};
export const FILA_COMPRA = `f.id::int AS id, f.public_id::text AS "publicId", f.numero, f.proveedor_id::int AS proveedor_id, f.proveedor, coalesce(f.rnc, '') AS rnc, coalesce(f.ncf, '') AS ncf,
  coalesce(f.ncf_modificado, '') AS ncf_modificado, f.tipo_bienes, f.fecha::text AS fecha, f.vence::text AS vence, f.concepto_id::int AS concepto_id,
  coalesce((SELECT nombre FROM contabilidad.conceptos WHERE id = f.concepto_id), '') AS concepto, f.cuenta_id::int AS cuenta_id, f.centro_costo_id::int AS centro_costo_id,
  f.servicios::float AS servicios, f.bienes::float AS bienes, f.itbis::float AS itbis, f.itbis_costo, f.ret_itbis_pct::float AS ret_itbis_pct, f.itbis_retenido::float AS itbis_retenido,
  coalesce(f.isr_tipo, '') AS isr_tipo, f.ret_isr_pct::float AS ret_isr_pct, f.isr_retenido::float AS isr_retenido, f.isc::float AS isc, f.otros::float AS otros, f.propina::float AS propina,
  f.total::float AS total, f.a_pagar::float AS a_pagar, f.pagado::float AS pagado, (f.a_pagar - f.pagado)::float AS saldo, f.estado,
  coalesce((SELECT numero FROM contabilidad.asientos WHERE id = f.asiento_id), '') AS asiento, coalesce(f.notas, '') AS notas,
  (f.estado IN ('pendiente', 'parcial') AND coalesce(f.vence, f.fecha) < ${HOY}) AS vencida,
  CASE WHEN f.estado IN ('pendiente', 'parcial') THEN (${HOY} - coalesce(f.vence, f.fecha))::int END AS dias,
  (SELECT count(*)::int FROM compras.pagos p WHERE p.factura_id = f.id AND NOT p.anulado) AS pagos`;

export async function listarCompras(q: Quien, sp: URLSearchParams): Promise<PaginaCompras> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver las compras.');
  const v = (Object.keys(VISTA) as VistaCompras[]).includes(sp.get('vista') as VistaCompras) ? sp.get('vista') as VistaCompras : 'por_pagar';
  const t = (sp.get('q') ?? '').trim().slice(0, 80), page = Math.max(1, Number(sp.get('p')) || 1);
  const busca = t ? `AND sistema.sin_tildes(f.proveedor || ' ' || coalesce(f.ncf, '') || ' ' || coalesce(f.rnc, '') || ' ' || f.numero || ' ' || coalesce(f.notas, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%'` : '';
  const w = `FROM compras.facturas f WHERE ${VISTA[v]} ${busca}`;
  const total = await num(`SELECT count(*) ${w}`, { t });
  const items = await sel<FacturaCompra>(`SELECT ${FILA_COMPRA} ${w} ORDER BY ${v === 'por_pagar' ? 'coalesce(f.vence, f.fecha), f.id' : 'f.fecha DESC, f.id DESC'} LIMIT ${POR} OFFSET :o`, { t, o: (page - 1) * POR });
  const cuenta = await sel<{ k: VistaCompras; n: number }>((Object.entries(VISTA) as [VistaCompras, string][]).map(([k, x]) => `SELECT '${k}' AS k, count(*)::int AS n FROM compras.facturas f WHERE ${x}`).join(' UNION ALL '));
  const mes = `date_trunc('month', ${HOY})`;
  const pulso = (await uno<PaginaCompras['pulso']>(`SELECT coalesce(sum(a_pagar - pagado) FILTER (WHERE estado IN ('pendiente', 'parcial')), 0)::float AS "porPagar",
      coalesce(sum(a_pagar - pagado) FILTER (WHERE estado IN ('pendiente', 'parcial') AND coalesce(vence, fecha) < ${HOY}), 0)::float AS vencido,
      coalesce(sum(total) FILTER (WHERE estado <> 'anulada' AND fecha >= ${mes}), 0)::float AS "compradoMes",
      coalesce(sum(itbis_retenido + isr_retenido) FILTER (WHERE estado <> 'anulada' AND fecha >= ${mes}), 0)::float AS "retenidoMes"
    FROM compras.facturas WHERE deleted_at IS NULL`))!;
  return { items, total, page, pages: Math.max(1, Math.ceil(total / POR)), vistas: Object.fromEntries(cuenta.map((x) => [x.k, x.n])) as Record<VistaCompras, number>, pulso };
}

export async function leerCompra(q: Quien, id: number) {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver las compras.');
  const f = await uno<FacturaCompra>(`SELECT ${FILA_COMPRA} FROM compras.facturas f WHERE f.id = :id AND ${VIVA}`, { id });
  if (!f) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
  const pagos = await sel<PagoCompra>(`SELECT p.id::int AS id, p.fecha::text AS fecha, p.monto::float AS monto, p.origen_tipo || ':' || p.origen_id AS origen,
      coalesce(CASE p.origen_tipo WHEN 'caja' THEN (SELECT nombre FROM contabilidad.caja_chica WHERE id = p.origen_id)
        ELSE (SELECT nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) FROM contabilidad.bancos WHERE id = p.origen_id) END, '') AS origen_nombre,
      p.forma, coalesce(p.referencia, '') AS referencia, coalesce((SELECT numero FROM contabilidad.asientos WHERE id = p.asiento_id), '') AS asiento, p.anulado,
      coalesce((SELECT nombre FROM seguridad.usuarios WHERE id = p.creado_por), '') AS por
    FROM compras.pagos p WHERE p.factura_id = :id ORDER BY p.fecha, p.id`, { id });
  return { factura: f, pagos };
}

/** El número siguiente de compra (CP-00001), bajo candado: también lo usa la compra del médico (hon-3b). */
export async function numeroCompraNuevo(c: Cliente): Promise<string> {
  const pre = (await cfgTexto('cmp_prefijo', 'CP')).replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'CP';
  await c.query('SELECT pg_advisory_xact_lock(4210)');
  return `${pre}-${String((await num(`SELECT coalesce(max(nullif(regexp_replace(split_part(numero, '-', 2), '\\D', '', 'g'), '')::bigint), 0) + 1 FROM compras.facturas WHERE numero LIKE :l`, { l: `${pre}-%` }, c))).padStart(5, '0')}`;
}

/** hon-3b: la compra de una liquidación de honorarios se corrige o se anula desde la liquidación (su NCF, su retención y su estado van juntos). */
async function exigirCompraLibre(c: Cliente, id: number) {
  const l = await uno<{ id: number }>(`SELECT id::int FROM nomina.honorario_liquidaciones WHERE compra_id = :id AND estado <> 'anulada' AND deleted_at IS NULL`, { id }, c);
  if (l) throw err('Esta compra es de una liquidación de honorarios: corríjala o anúlela desde Nómina › Honorarios › Liquidaciones. Pagarla sí se puede aquí.', 409, 'honorarios');
}

const n2 = (v: unknown) => r2(Math.max(0, Number(v) || 0));
export async function guardarCompra(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_contabilidad' : 'puede_crear_contabilidad', 'No tienes permiso para guardar compras.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : '', vence = /^\d{4}-\d{2}-\d{2}$/.test(s(i.vence)) ? s(i.vence) : null;
  const ncf = s(i.ncf).replace(/\s+/g, '').toUpperCase() || null, ncfMod = s(i.ncf_modificado).replace(/\s+/g, '').toUpperCase() || null, rnc = s(i.rnc).replace(/\D/g, '') || null;
  const prov = s(i.proveedor).trim().slice(0, 200), pid = Number(i.proveedor_id) || null;
  const m = { servicios: n2(i.servicios), bienes: n2(i.bienes), itbis: n2(i.itbis), ret_itbis_pct: Math.min(100, n2(i.ret_itbis_pct)), ret_isr_pct: Math.min(100, n2(i.ret_isr_pct)), isc: n2(i.isc), otros: n2(i.otros), propina: n2(i.propina) };
  const c0 = calcularCompra(m);
  if (!fecha) throw err('La fecha no es válida.');
  if (!prov) throw err('Escribe o elige el proveedor.');
  if (!(m.servicios + m.bienes > 0)) throw err('Escribe el monto en servicios o en bienes.');
  if (ncf && !ncfGastoValido(ncf)) throw err('El NCF no es válido: B + 10 dígitos o E + 12 dígitos.');
  if (ncfMod && !ncfGastoValido(ncfMod)) throw err('El NCF modificado no es válido.');
  if (rnc && ![9, 11].includes(rnc.length)) throw err('El RNC debe tener 9 dígitos (u 11 si es una cédula).');
  if (vence && vence < fecha) throw err('El vencimiento no puede ser antes de la fecha.');
  if (m.ret_isr_pct > 0 && !s(i.isr_tipo)) throw err('Elige el tipo de retención de ISR (lo pide el 606).');
  if (ncf && !i.confirmar_duplicado) {
    const dup = await uno<{ numero: string; fecha: string }>(`SELECT numero, fecha::text AS fecha FROM compras.facturas WHERE upper(ncf) = :ncf AND id <> :id AND deleted_at IS NULL AND estado <> 'anulada'
      AND (:rnc::text IS NULL OR coalesce(rnc, '') IN ('', :rnc)) LIMIT 1`, { ncf, id, rnc });
    if (dup) throw err(`Ese NCF ya está en la compra ${dup.numero} del ${dup.fecha}. Si de verdad es otra, marca «Guardar aunque se repita».`, 409, 'duplicado');
  }
  const per = await periodoDe(fecha);
  const v = { ...m, ...c0, fecha, vence, ncf, ncfMod, rnc, prov, pid, tb: /^(0[1-9]|1[01])$/.test(s(i.tipo_bienes)) ? s(i.tipo_bienes) : '02', costo: i.itbis_costo !== false,
    isr: m.ret_isr_pct > 0 ? s(i.isr_tipo).slice(0, 2) : null, con: Number(i.concepto_id) || null, cta: Number(i.cuenta_id) || null, cc: Number(i.centro_costo_id) || null,
    notas: s(i.notas).trim().slice(0, 1000) || null, u: q.uid, id };
  const COLS = `proveedor_id = :pid, proveedor = :prov, rnc = :rnc, ncf = :ncf, ncf_modificado = :ncfMod, tipo_bienes = :tb, fecha = :fecha, vence = :vence, concepto_id = :con,
    cuenta_id = :cta, centro_costo_id = :cc, servicios = :servicios, bienes = :bienes, itbis = :itbis, itbis_costo = :costo, ret_itbis_pct = :ret_itbis_pct,
    itbis_retenido = :itbis_retenido, isr_tipo = :isr, ret_isr_pct = :ret_isr_pct, isr_retenido = :isr_retenido, isc = :isc, otros = :otros, propina = :propina,
    total = :total, a_pagar = :a_pagar, notas = :notas`;
  const r = await tx(async (c) => {
    let fid = id;
    if (id) {
      const a = await uno<Record<string, unknown>>(`SELECT *, fecha::text AS f FROM compras.facturas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
      if (!a) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
      if (a.estado === 'anulada') throw err('Esa factura está anulada.');
      await exigirCompraLibre(c, id);
      if (Number(a.pagado) > 0 && (r2(Number(a.a_pagar)) !== c0.a_pagar || String(a.f) !== fecha)) throw err('Ya tiene pagos: no se le pueden cambiar los montos ni la fecha. Anula los pagos primero.');
      if (per.cerrado && String(a.f) !== fecha) throw err(`El período ${per.nombre} está cerrado.`);
      await desasentarFactura(c, a, q.uid, 'factura de compra editada');
      await ej(`UPDATE compras.facturas SET ${COLS} WHERE id = :id`, v, c);
    } else {
      if (per.cerrado) throw err(`El período ${per.nombre} está cerrado: cambia la fecha o reabre el período.`);
      const nro = await numeroCompraNuevo(c);
      fid = (await uno<{ id: number }>(`INSERT INTO compras.facturas (numero, proveedor, fecha, creado_por) VALUES (:nro, :prov, :fecha, :u) RETURNING id::int AS id`, { ...v, nro }, c))!.id;
      await ej(`UPDATE compras.facturas SET ${COLS} WHERE id = :id`, { ...v, id: fid }, c);
    }
    const f = await uno<Record<string, unknown>>(`SELECT *, fecha::text AS f FROM compras.facturas WHERE id = :fid`, { fid }, c);
    return { fid, numero: String(f!.numero), as: await asentarFactura(c, f!, q.uid) };
  });
  const extra = r.as.numero ? ` Asiento ${r.as.numero}.` : r.as.aviso ? ` ${r.as.aviso}` : '';
  await registrarLog(q.uid, id ? 'editar_compra' : 'crear_compra', 'compras', `${id ? 'Editó' : 'Registró'} la compra ${r.numero} de ${prov} por ${dinero(c0.total)}${ncf ? ` (NCF ${ncf})` : ''}`, p, { referencia: r.fid });
  return { id: r.fid, numero: r.numero, mensaje: `${id ? 'Compra actualizada.' : 'Compra registrada.'}${extra}` };
}

export async function anularCompra(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para anular compras.');
  const id = Number(i.id) || 0, motivo = s(i.motivo).trim().slice(0, 300);
  if (motivo.length < 4) throw err('Escribe el motivo de la anulación.');
  const n = await tx(async (c) => {
    const f = await uno<Record<string, unknown>>(`SELECT * FROM compras.facturas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!f) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
    if (f.estado === 'anulada') throw err('Ya estaba anulada.');
    await exigirCompraLibre(c, id);
    if (Number(f.pagado) > 0) throw err('Tiene pagos vigentes: anúlalos primero (el dinero vuelve a la caja o al banco).');
    await desasentarFactura(c, f, q.uid, `compra anulada: ${motivo}`);
    await ej(`UPDATE compras.facturas SET estado = 'anulada', motivo_anulacion = :motivo, anulada_en = now() WHERE id = :id`, { id, motivo }, c);
    return String(f.numero);
  });
  await registrarLog(q.uid, 'anular_compra', 'compras', `Anuló la compra ${n}: ${motivo}`, p, { referencia: id });
  return { mensaje: `Compra ${n} anulada.` };
}
