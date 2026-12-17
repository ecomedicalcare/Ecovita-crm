import { ISR_TIPO_HONORARIOS, calcularCompra, errorNcfMedico, numeroLiq, retencionNueva, type CompraLiq, type FilaLiqHonorario } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { periodoDe } from '../agenda/contab';
import { asentarFactura, desasentarFactura } from '../compras/contab';
import { numeroCompraNuevo } from '../compras/facturas';
import { ANECF_INSERT } from '../fiscal/ecf/anecf';
import { tomarNcf } from '../fiscal/ncf';
import { hoyRD } from './comun';

/**
 * La compra del médico (hon-3b, L9 y L10). Al aprobar: el comprobante (el NCF que emite el médico, o un B11 de la clínica
 * si es persona física sin comprobante) y la compra con su asiento (Gasto honorarios contra Proveedores e ISR retenido).
 * Anular la liquidación anula la compra (sin pagos) y manda el B11 al 608. Todo en la transacción de quien llama.
 */
type Liq = FilaLiqHonorario;
export interface Comprobante { ncf: string; origen: 'medico' | 'clinica'; tipo: number | null; sec: number | null; rnc: string | null }
const no = (msg: string, campo: string) => new HttpError(409, msg, campo);
const tipoPorCodigo = async (c: Cliente, codigo: string) =>
  (await uno<{ id: number }>(`SELECT id::int FROM finanzas.ncf_tipos WHERE upper(codigo) = :codigo AND deleted_at IS NULL ORDER BY id LIMIT 1`, { codigo }, c))?.id ?? null;

/** L9: el comprobante de la liquidación al aprobar. */
export async function fijarComprobante(c: Cliente, l: Liq, x: { ncf?: string; confirmar_duplicado?: boolean }): Promise<Comprobante> {
  if (l.emite_comprobante) {
    const ncf = (x.ncf ?? '').replace(/\s+/g, '').toUpperCase(), e = errorNcfMedico(ncf);
    if (e) throw no(e, 'ncf');
    const rnc = (l.rnc ?? '').replace(/\D/g, '') || null;
    if (!x.confirmar_duplicado) {
      const dup = await uno<{ numero: string }>(`SELECT numero FROM compras.facturas WHERE upper(ncf) = :ncf AND deleted_at IS NULL AND estado <> 'anulada'
        AND (:rnc::text IS NULL OR coalesce(rnc, '') IN ('', :rnc)) LIMIT 1`, { ncf, rnc }, c);
      if (dup) throw no(`Ese NCF ya está en la compra ${dup.numero}. Si de verdad es otro comprobante, marque «Aprobar aunque se repita».`, 'duplicado');
    }
    return { ncf, origen: 'medico', tipo: await tipoPorCodigo(c, ncf.slice(0, 3)), sec: null, rnc };
  }
  if (l.persona === 'sociedad') throw no('Una sociedad emite su propio comprobante: márquelo en su acuerdo (Honorarios › Acuerdos) y escriba su NCF.', 'ncf');
  const ced = await uno<{ v: string }>(`SELECT regexp_replace(coalesce(cedula, ''), '\\D', '', 'g') AS v FROM clinico.medicos WHERE id = :id`, { id: l.medico_id }, c);
  const rnc = (l.rnc ?? '').replace(/\D/g, '') || ced?.v || '';
  if (rnc.length !== 11) throw no('Para el B11 hace falta la cédula del médico (11 dígitos): complétela en su ficha.', 'cedula');
  const tipo = await tipoPorCodigo(c, 'B11');
  const t = tipo ? await tomarNcf(c, tipo) : null;
  if (!t) throw no('No hay una secuencia B11 (proveedores informales) activa y con números: agréguela en Fiscal › NCF y vuelva a aprobar.', 'ncf_b11');
  return { ncf: t.ncf, origen: 'clinica', tipo, sec: t.secuenciaId, rnc };
}

/** El día de pago sugerido (L11): el próximo con ese número desde la fecha, sin pasarse del fin de mes. */
export function vencePorDia(fecha: string, dia: number): string | null {
  if (!(dia >= 1 && dia <= 31)) return null;
  const y = Number(fecha.slice(0, 4)), m = Number(fecha.slice(5, 7));
  const en = (yy: number, mm: number) => { const fin = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(dia, fin)).padStart(2, '0')}`; };
  const este = en(y, m);
  return este >= fecha ? este : m === 12 ? en(y + 1, 1) : en(y, m + 1);
}

/** L10: la compra del médico y su asiento. Devuelve el número de la compra y el aviso si quedó sin asiento. */
export async function crearCompraLiq(c: Cliente, l: Liq, k: Comprobante, uid: number) {
  const fecha = hoyRD(), per = await periodoDe(fecha, c);
  if (per.cerrado) throw no(`El período ${per.nombre} está cerrado: no se puede registrar la compra del médico.`, 'periodo');
  const [cuenta, concepto, dia] = await Promise.all([cfgNum('hon_cuenta_gasto_id', 0, 0, 1e12), cfgNum('hon_concepto_id', 0, 0, 1e12), cfgNum('hon_dia_pago', 0, 0, 31)]);
  const m = calcularCompra({ servicios: l.bruto, bienes: 0, itbis: 0, ret_itbis_pct: 0, ret_isr_pct: l.retencion_pct, isc: 0, otros: 0, propina: 0 });
  const numero = await numeroCompraNuevo(c);
  const v = { numero, prov: l.medico, rnc: k.rnc, ncf: k.ncf, fecha, vence: vencePorDia(fecha, dia), con: concepto || null, cta: cuenta || null,
    servicios: l.bruto, pct: l.retencion_pct, isr: l.retencion_pct > 0 ? ISR_TIPO_HONORARIOS : null, ret: m.isr_retenido, total: m.total, ap: m.a_pagar,
    notas: `Honorarios ${l.mes} · liquidación ${numeroLiq(l.id)}`, u: uid };
  const id = (await uno<{ id: number }>(`INSERT INTO compras.facturas (numero, proveedor, rnc, ncf, tipo_bienes, fecha, vence, concepto_id, cuenta_id, servicios,
      bienes, itbis, itbis_costo, ret_itbis_pct, itbis_retenido, isr_tipo, ret_isr_pct, isr_retenido, isc, otros, propina, total, a_pagar, notas, creado_por)
    VALUES (:numero, :prov, :rnc, :ncf, '02', :fecha, :vence, :con, :cta, :servicios, 0, 0, true, 0, 0, :isr, :pct, :ret, 0, 0, 0, :total, :ap, :notas, :u)
    RETURNING id::int AS id`, v, c))!.id;
  const f = await uno<Record<string, unknown>>(`SELECT *, fecha::text AS f FROM compras.facturas WHERE id = :id`, { id }, c);
  const as = await asentarFactura(c, f!, uid);
  return { id, numero, asiento: as.numero ?? null, aviso: as.aviso ?? null };
}

export async function compraDeLiq(c: Cliente | undefined, compraId: number | null): Promise<CompraLiq | null> {
  if (!compraId) return null;
  return (await uno<CompraLiq>(`SELECT f.id::int, f.numero, f.estado, f.a_pagar::float8 AS a_pagar, f.pagado::float8 AS pagado, (f.a_pagar - f.pagado)::float8 AS saldo,
      coalesce((SELECT numero FROM contabilidad.asientos WHERE id = f.asiento_id), '') AS asiento FROM compras.facturas f WHERE f.id = :id`, { id: compraId }, c)) ?? null;
}

/** Anular una liquidación aprobada: su compra (si no tiene pagos) y, si el comprobante era de la clínica, el B11 al 608. */
export async function anularCompraLiq(c: Cliente, l: Liq, uid: number, motivo: string) {
  if (!l.compra_id) return;
  const f = await uno<Record<string, unknown>>(`SELECT * FROM compras.facturas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id: l.compra_id }, c);
  if (!f || f.estado === 'anulada') return;
  if (Number(f.pagado) > 0) throw no('Tiene pagos: anúlelos primero desde Compras (el dinero vuelve a la caja o al banco).', 'pagos');
  await desasentarFactura(c, f, uid, `liquidación de honorarios anulada: ${motivo}`);
  await ej(`UPDATE compras.facturas SET estado = 'anulada', motivo_anulacion = :m, anulada_en = now() WHERE id = :id`, { id: l.compra_id, m: motivo.slice(0, 300) }, c);
  const k = await uno<{ ncf: string; tipo: number | null; sec: number | null }>(`SELECT ncf, ncf_tipo_id::int AS tipo, secuencia_id::int AS sec
    FROM nomina.honorario_liquidaciones WHERE id = :id AND ncf_origen = 'clinica' AND ncf IS NOT NULL`, { id: l.id }, c);
  if (k) await ej(`INSERT INTO finanzas.ncf_anulados (ncf_tipo_id, secuencia_id, desde_ncf, hasta_ncf, cantidad, motivo, fecha, nota, creado_por, ${ANECF_INSERT.cols})
    VALUES (:tipo, :sec, :ncf, :ncf, 1, '04', (now() AT TIME ZONE 'America/Santo_Domingo')::date, :nota, :u, ${ANECF_INSERT.vals})`,
    { ...k, ncf_anecf: k.ncf, nota: `Liquidación ${numeroLiq(l.id)} anulada`.slice(0, 200), u: uid }, c);
}

/** L8: la tasa cambió antes del primer pago. Se rehacen la retención y el neto, y la compra con su asiento. */
export async function ajustarRetencion(c: Cliente, l: Liq, tasa: number, uid: number) {
  const r = retencionNueva(l.bruto, l.persona, tasa);
  await ej(`UPDATE nomina.honorario_liquidaciones SET retencion_pct = :retencion_pct, retencion = :retencion, neto = :neto WHERE id = :id`, { ...r, id: l.id }, c);
  if (!l.compra_id) return r;
  const f = await uno<Record<string, unknown>>(`SELECT * FROM compras.facturas WHERE id = :id FOR UPDATE`, { id: l.compra_id }, c);
  await desasentarFactura(c, f!, uid, 'retención de honorarios ajustada a la fecha del pago');
  await ej(`UPDATE compras.facturas SET ret_isr_pct = :retencion_pct, isr_retenido = :retencion, isr_tipo = CASE WHEN :retencion_pct::numeric > 0 THEN :t END,
    a_pagar = total - itbis_retenido - :retencion WHERE id = :id`, { ...r, t: ISR_TIPO_HONORARIOS, id: l.compra_id }, c);
  const g = await uno<Record<string, unknown>>(`SELECT *, fecha::text AS f FROM compras.facturas WHERE id = :id`, { id: l.compra_id }, c);
  await asentarFactura(c, g!, uid);
  return r;
}
