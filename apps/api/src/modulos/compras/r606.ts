import type { Fila606, Reporte606 } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgTexto } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { err, exigir, r2, type Quien } from '../tesoreria/comun';

/**
 * Formato 606 de la DGII (compras de bienes y servicios) del mes: una fila por factura de compra y por gasto con NCF, con
 * todas sus casillas (tipo de bienes, servicios/bienes, ITBIS facturado, retenido, llevado al costo, por adelantar,
 * retención ISR, ISC, otros, propina, forma de pago) y lo que le falta a cada una. Corrige el CRM, cuyo «exportar 606»
 * sacaba las facturas de VENTA (eso es el 607). Los comprobantes de consumo (B02/E32) no dan crédito fiscal: no van.
 */
const NCF = /^(B\d{10}|E\d{12})$/;
const consumo = (ncf: string) => /^(B02|E32)/.test(ncf);
const ymd = (f: string) => f.replace(/-/g, '');

export async function reporte606(q: Quien, periodo0: string | null): Promise<Reporte606> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver el 606.');
  const periodo = /^\d{4}-(0[1-9]|1[0-2])$/.test(periodo0 ?? '') ? periodo0! : new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 7);
  const p = { d: `${periodo}-01` }, alCosto = (await cfgTexto('cmp_itbis_costo', '1')) !== '0';
  const compras = await sel<Record<string, unknown>>(`SELECT f.id::int AS id, f.numero, f.proveedor, coalesce(f.rnc, '') AS rnc, upper(coalesce(f.ncf, '')) AS ncf, coalesce(f.ncf_modificado, '') AS ncf_mod,
      f.tipo_bienes, f.fecha::text AS fecha, f.servicios::float AS servicios, f.bienes::float AS bienes, f.itbis::float AS itbis, f.itbis_costo, f.itbis_retenido::float AS itbis_ret,
      coalesce(f.isr_tipo, '') AS isr_tipo, f.isr_retenido::float AS isr_ret, f.isc::float AS isc, f.otros::float AS otros, f.propina::float AS propina, f.estado,
      (SELECT max(fecha)::text FROM compras.pagos WHERE factura_id = f.id AND NOT anulado) AS pago, (SELECT array_agg(DISTINCT forma) FROM compras.pagos WHERE factura_id = f.id AND NOT anulado) AS formas,
      EXISTS (SELECT 1 FROM nomina.honorario_liquidaciones l WHERE l.compra_id = f.id) AS hon
    FROM compras.facturas f WHERE f.deleted_at IS NULL AND f.estado <> 'anulada' AND f.fecha >= :d::date AND f.fecha < :d::date + interval '1 month' ORDER BY f.fecha, f.id LIMIT 5000`, p);
  const gastos = await sel<Record<string, unknown>>(`SELECT g.id::int AS id, coalesce(nullif(g.numero, ''), 'G-' || lpad(coalesce(g.numero_secuencial, g.id)::text, 5, '0')) AS numero, coalesce(g.proveedor, '') AS proveedor,
      coalesce(g.rnc, '') AS rnc, upper(coalesce(g.ncf, '')) AS ncf, coalesce(g.tipo_bienes, '02') AS tipo_bienes, g.fecha::text AS fecha, coalesce(g.monto, 0)::float AS monto,
      coalesce(g.itbis_monto, 0)::float AS itbis, g.estado, g.pago_origen_tipo
    FROM contabilidad.gastos g WHERE g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo' AND coalesce(g.estado, '') <> 'anulado' AND nullif(btrim(g.ncf), '') IS NOT NULL
      AND g.fecha >= :d::date AND g.fecha < :d::date + interval '1 month' ORDER BY g.fecha, g.id LIMIT 5000`, p);
  const filas: Fila606[] = [], hon = new Set<number>();
  for (const c of compras) {
    const itbis = Number(c.itbis), costo = c.itbis_costo ? itbis : 0, formas = (c.formas as string[] | null) ?? [];
    if (c.hon) hon.add(Number(c.id));
    filas.push({ origen: 'compra', id: Number(c.id), numero: String(c.numero), proveedor: String(c.proveedor), rnc: String(c.rnc), tipo_id: '', tipo_bienes: String(c.tipo_bienes),
      ncf: String(c.ncf), ncf_modificado: String(c.ncf_mod), fecha: String(c.fecha), fecha_pago: c.estado === 'pagada' || Number(c.itbis_ret) + Number(c.isr_ret) > 0 ? String(c.pago ?? '') : '',
      servicios: Number(c.servicios), bienes: Number(c.bienes), total: r2(Number(c.servicios) + Number(c.bienes)), itbis, itbis_retenido: Number(c.itbis_ret), itbis_proporcional: 0,
      itbis_costo: costo, itbis_adelantar: r2(itbis - costo), isr_tipo: String(c.isr_tipo), isr_retenido: Number(c.isr_ret), isc: Number(c.isc), otros: Number(c.otros), propina: Number(c.propina),
      forma: formas.length === 0 ? '04' : formas.length === 1 ? formas[0]! : '07', problemas: [] });
  }
  for (const g of gastos) {
    const itbis = Number(g.itbis), base = r2(Number(g.monto)), bien = ['09', '10'].includes(String(g.tipo_bienes)), costo = alCosto ? itbis : 0;
    filas.push({ origen: 'gasto', id: Number(g.id), numero: String(g.numero), proveedor: String(g.proveedor), rnc: String(g.rnc), tipo_id: '', tipo_bienes: String(g.tipo_bienes), ncf: String(g.ncf),
      ncf_modificado: '', fecha: String(g.fecha), fecha_pago: g.estado === 'pagado' ? String(g.fecha) : '', servicios: bien ? 0 : base, bienes: bien ? base : 0, total: base, itbis,
      itbis_retenido: 0, itbis_proporcional: 0, itbis_costo: costo, itbis_adelantar: r2(itbis - costo), isr_tipo: '', isr_retenido: 0, isc: 0, otros: 0, propina: 0,
      forma: g.estado !== 'pagado' ? '04' : g.pago_origen_tipo === 'caja' ? '01' : '02', problemas: [] });
  }
  const vistos = new Map<string, number>();
  for (const f of filas) vistos.set(`${f.rnc}|${f.ncf}`, (vistos.get(`${f.rnc}|${f.ncf}`) ?? 0) + 1);
  for (const f of filas) {
    const rnc = f.rnc.replace(/\D/g, '');
    f.rnc = rnc; f.tipo_id = rnc.length === 9 ? '1' : rnc.length === 11 ? '2' : '';
    if (!f.ncf) f.problemas.push('Sin NCF'); else if (!NCF.test(f.ncf)) f.problemas.push('NCF mal escrito');
    if (consumo(f.ncf)) f.problemas.push('Comprobante de consumo: no da crédito fiscal ni va en el 606');
    if (!rnc) f.problemas.push('Sin RNC del proveedor'); else if (!f.tipo_id) f.problemas.push('RNC de largo inválido');
    if ((vistos.get(`${f.rnc}|${f.ncf}`) ?? 0) > 1) f.problemas.push('NCF repetido en el mes');
    if (f.isr_retenido > 0 && !f.isr_tipo) f.problemas.push('Falta el tipo de retención ISR');
    // hon-4a1 (P5): la liquidación de honorarios aprobada sin pagar no tiene retención que declarar todavía
    if (f.origen === 'compra' && hon.has(f.id) && !f.fecha_pago) f.problemas.push('Liquidación de honorarios aprobada sin pagar: la retención se declara cuando se pague');
    else if (f.itbis_retenido + f.isr_retenido > 0 && !f.fecha_pago) f.problemas.push('Tiene retenciones y no tiene fecha de pago');
  }
  const ok = filas.filter((f) => !f.problemas.length), sum = (k: keyof Fila606) => r2(ok.reduce((a, f) => a + Number(f[k]), 0));
  return { periodo, filas, listos: ok.length, rnc_emisor: (await cfgTexto('clinic_rnc', '')).replace(/\D/g, ''),
    totales: { total: sum('total'), itbis: sum('itbis'), itbis_retenido: sum('itbis_retenido'), itbis_costo: sum('itbis_costo'), itbis_adelantar: sum('itbis_adelantar'), isr_retenido: sum('isr_retenido') } };
}

/** El TXT del 606 (cabecera 606|RNC|AAAAMM|cantidad y una línea por registro listo), para la herramienta de la DGII. */
export async function txt606(q: Quien, periodo: string | null, p: Peticion): Promise<Response> {
  const r = await reporte606(q, periodo);
  if (!r.rnc_emisor) throw err('Falta el RNC de la clínica en Configuraciones › Mi empresa.');
  const m = (n: number) => (n ? n.toFixed(2) : '');
  const ok = r.filas.filter((f) => !f.problemas.length);
  const lineas = [`606|${r.rnc_emisor}|${r.periodo.replace('-', '')}|${ok.length}`, ...ok.map((f) => [f.rnc, f.tipo_id, f.tipo_bienes, f.ncf, f.ncf_modificado, ymd(f.fecha), f.fecha_pago ? ymd(f.fecha_pago) : '',
    m(f.servicios), m(f.bienes), m(f.total), m(f.itbis), m(f.itbis_retenido), m(f.itbis_proporcional), m(f.itbis_costo), m(f.itbis_adelantar), '', f.isr_tipo, m(f.isr_retenido), '',
    m(f.isc), m(f.otros), m(f.propina), f.forma].join('|'))];
  await registrarLog(q.uid, 'exportar_606', 'compras', `Exportó el 606 de ${r.periodo}: ${ok.length} registros (${r.filas.length - ok.length} con pendientes no incluidos)`, p);
  return new Response(`${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="DGII_F_606_${r.rnc_emisor}_${r.periodo.replace('-', '')}.TXT"` } });
}
