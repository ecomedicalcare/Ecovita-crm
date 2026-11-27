import type { MetodoCobro } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';
import { r2 } from '../tesoreria/comun';
import { asentarNota } from './contabNota';

import { cuentaCajaDelCobro } from './cajaFisica';
/**
 * Asientos de Ventas (fin-8c). Emitir la factura: Debe Clientes por cobrar · Haber ingresos (la «Cuenta de venta» de cada
 * ítem o la general) + ITBIS por pagar; con cuenta de descuentos, el ingreso va bruto y el descuento al Debe. Cobrar: Debe
 * caja/banco según el método · Haber Clientes por cobrar. Anular: se revierte (en período cerrado, reversa con fecha de hoy).
 * Lo facturado desde una cita no se asienta aquí: la Agenda ya asentó su cobro (así no se cuenta dos veces). Una moneda
 * extranjera se pasa a pesos con la tasa del documento. Si falta una cuenta o el período está cerrado, el documento se
 * guarda igual, sin asiento, y se avisa; «Contabilizar pendientes» los asienta después.
 */
type F = Record<string, unknown>;
export const k = (c: string) => cfgNum(c, 0, 0, 1e12);
export const METODO_CFG: Record<MetodoCobro, [string, string]> = {
  efectivo: ['vta_cuenta_cobro_efectivo_id', 'efectivo'], tarjeta: ['vta_cuenta_cobro_tarjeta_id', 'tarjeta'], transferencia: ['vta_cuenta_cobro_banco_id', 'transferencia'],
  cheque: ['vta_cuenta_cobro_banco_id', 'cheque'], seguro: ['vta_cuenta_cobro_seguro_id', 'seguro (ARS)'], otro: ['vta_cuenta_cobro_banco_id', 'otros métodos'],
};
export const AJ = 'Configuraciones › Finanzas › Contabilidad';

export async function diario(c: Cliente) {
  const did = (await k('vta_diario_id')) || (await k('diario_ingresos_caja_id'));
  return did ? (await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c)) ?? null : null;
}

/** Asiento de la factura emitida; devuelve su número, un aviso (por qué no) o nada (no le toca). */
export async function asentarVenta(c: Cliente, id: number, uid: number): Promise<{ numero?: string; aviso?: string }> {
  const d = await uno<F>(`SELECT id, tipo, estado, origen, coalesce(numero, '') AS numero, coalesce(ncf, '') AS ncf, cliente_nombre, to_char(fecha, 'YYYY-MM-DD') AS f,
      coalesce(nullif(tasa_cambio, 0), 1)::float AS tasa, asiento_id FROM ventas.documentos WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c); // H11: dos «Contabilizar» a la vez no duplican
  if (d?.tipo === 'nota_credito') return asentarNota(c, id, uid); // flu-2 / H3: «Contabilizar pendientes» también asienta las notas
  if (!d || d.tipo !== 'factura' || d.origen === 'cita' || d.asiento_id || !['emitida', 'parcial', 'pagada'].includes(String(d.estado))) return {};
  if (d.origen === 'ars') return asentarLoteArs(c, d, uid); // fin-9c: no repite el ingreso
  const [dia, cxc, ing, itbis, desc] = [await diario(c), await k('vta_cuenta_cxc_id'), await k('vta_cuenta_ingresos_id'), await k('vta_cuenta_itbis_id'), await k('vta_cuenta_descuentos_id')];
  const falta = [!dia && 'el diario de ventas', !cxc && 'la cuenta de Clientes por cobrar', !ing && 'la cuenta de ingresos'].filter(Boolean);
  if (!dia || falta.length) return { aviso: `Sin asiento: falta ${falta.join(' y ')} en ${AJ}.` };
  const ls = await sel<{ cta: number | null; sub: number; des: number; iva: number }>(`SELECT i.cuenta_venta_id::int AS cta, l.subtotal::float AS sub, l.descuento::float AS des, l.impuesto::float AS iva
    FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :id ORDER BY l.orden`, { id }, c);
  const tasa = Number(d.tasa), $ = (n: number) => r2(n * tasa), iva = $(ls.reduce((a, l) => a + l.iva, 0)), dsc = desc ? $(ls.reduce((a, l) => a + l.des, 0)) : 0;
  if (iva > 0 && !itbis) return { aviso: `Sin asiento: falta la cuenta de ITBIS por pagar en ${AJ}.` };
  const per = await periodoDe(String(d.f), c);
  if (per.cerrado) return { aviso: `Sin asiento: el período ${per.nombre} está cerrado (se contabiliza cuando lo reabran, desde Contabilidad › Resumen).` };
  const porCta = new Map<number, number>();
  for (const l of ls) { const cta = l.cta || ing; porCta.set(cta, r2((porCta.get(cta) ?? 0) + $(desc ? l.sub : l.sub - l.des))); }
  const haber = [...porCta].filter(([, m]) => m > 0).map(([cuenta, m]) => ({ cuenta, debe: 0, haber: m }));
  if (iva > 0) haber.push({ cuenta: itbis, debe: 0, haber: iva });
  const total = r2(haber.reduce((a, l) => a + l.haber, 0)), aCobrar = r2(total - dsc);
  if (!(aCobrar > 0)) return {};
  const txt = `Factura ${String(d.numero)}${d.ncf ? ` — NCF ${String(d.ncf)}` : ''} — ${String(d.cliente_nombre)}${tasa !== 1 ? ` (tasa ${tasa})` : ''}`.slice(0, 250);
  const lin = [{ cuenta: cxc, debe: aCobrar, haber: 0 }, ...(dsc > 0 ? [{ cuenta: desc, debe: dsc, haber: 0 }] : []), ...haber];
  const numero = await siguienteNumero(dia.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: dia.id, fecha: String(d.f), periodo: per.id, ref: `venta:${id}`, desc: txt, monto: total, uid }, lin.map((l) => ({ ...l, desc: txt })));
  await ej(`UPDATE ventas.documentos SET asiento_id = :aid WHERE id = :id`, { aid, id }, c);
  return { numero };
}

/** Asiento del cobro (solo si la factura tiene el suyo: así Clientes por cobrar cuadra). */
export async function asentarCobro(c: Cliente, cobroId: number, uid: number): Promise<{ numero?: string; aviso?: string }> {
  const x = await uno<F>(`SELECT c.id, c.numero, c.monto::float AS monto, c.metodo, c.asiento_id, to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f,
      d.asiento_id AS doc_asiento, coalesce(d.numero, '') AS factura, d.cliente_nombre, coalesce(nullif(d.tasa_cambio, 0), 1)::float AS tasa
    FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.id = :cobroId AND c.anulado_en IS NULL FOR UPDATE OF c`, { cobroId }, c);
  if (!x || x.asiento_id || !x.doc_asiento || Number(x.monto) <= 0) return {}; // la devolución de una nota de crédito va en el asiento de la nota
  const [clave, nombre] = METODO_CFG[x.metodo as MetodoCobro] ?? METODO_CFG.otro;
  // ag-2c: el efectivo de un turno con caja física va a la cuenta contable de esa caja (decisión 1 de Carlos)
  const [dia, cxc, cta] = [await diario(c), await k('vta_cuenta_cxc_id'), (x.metodo === 'efectivo' ? await cuentaCajaDelCobro(c, cobroId) : null) ?? (await k(clave))];
  if (!dia || !cxc || !cta) return { aviso: `Cobro sin asiento: falta la cuenta de cobros por ${nombre} en ${AJ}.` };
  const per = await periodoDe(String(x.f), c);
  if (per.cerrado) return { aviso: `Cobro sin asiento: el período ${per.nombre} está cerrado.` };
  const monto = r2(Number(x.monto) * Number(x.tasa)), txt = `Cobro ${String(x.numero)} de la factura ${String(x.factura)} — ${String(x.cliente_nombre)} (${nombre})`.slice(0, 250);
  const numero = await siguienteNumero(dia.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: dia.id, fecha: String(x.f), periodo: per.id, ref: `cobro:${cobroId}`, desc: txt, monto, uid },
    [{ cuenta: cta, debe: monto, haber: 0, desc: txt }, { cuenta: cxc, debe: 0, haber: monto, desc: txt }]);
  await ej(`UPDATE ventas.cobros SET asiento_id = :aid WHERE id = :cobroId`, { aid, cobroId }, c);
  return { numero };
}

/** Deshace el asiento de una factura o de un cobro (cancelado si el período está abierto; si no, reversa de hoy). */
export async function desasentar(c: Cliente, tabla: 'documentos' | 'cobros', id: number, uid: number, motivo: string) {
  const r = await uno<{ a: number | null }>(`SELECT asiento_id::int AS a FROM ventas.${tabla} WHERE id = :id`, { id }, c);
  if (!r?.a) return;
  await revertirAsiento(c, r.a, motivo, uid);
  await ej(`UPDATE ventas.${tabla} SET asiento_id = NULL WHERE id = :id`, { id }, c);
}

/** Facturas emitidas que deberían tener asiento y no lo tienen (por cuentas que faltaban o período cerrado). */
export const SIN_ASIENTO = `FROM ventas.documentos d WHERE d.deleted_at IS NULL AND d.asiento_id IS NULL AND ((d.tipo = 'factura' AND d.origen <> 'cita'
  AND d.estado IN ('emitida', 'parcial', 'pagada')) OR (d.tipo = 'nota_credito' AND d.estado = 'emitida'))`;
/** flu-1 / H11: cobros vigentes de facturas ya asentadas que no tienen su asiento (faltaba la cuenta del método o el período estaba cerrado). */
export const COBRO_SIN_ASIENTO = `FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.anulado_en IS NULL AND c.asiento_id IS NULL AND c.monto > 0
  AND d.asiento_id IS NOT NULL AND d.deleted_at IS NULL`;

/**
 * fin-9c · la factura del lote a la ARS: el ingreso ya se registró al completar cada cita (Debe «ARS por cobrar»), así que su
 * asiento solo lo pasa a Clientes por cobrar (Carlos, 27-nov): Debe Clientes por cobrar · Haber ARS por cobrar.
 */
async function asentarLoteArs(c: Cliente, d: F, uid: number): Promise<{ numero?: string; aviso?: string }> {
  const [dia, cxc, ars] = [await diario(c), await k('vta_cuenta_cxc_id'), await k('vta_cuenta_cobro_seguro_id')];
  if (!dia || !cxc || !ars) return { aviso: `Sin asiento: falta el diario de ventas, Clientes por cobrar o la cuenta de cobros a seguros (ARS por cobrar) en ${AJ}.` };
  const per = await periodoDe(String(d.f), c);
  if (per.cerrado) return { aviso: `Sin asiento: el período ${per.nombre} está cerrado.` };
  const total = r2(Number((await uno<{ t: number }>('SELECT total::float AS t FROM ventas.documentos WHERE id = :id', { id: d.id }, c))?.t ?? 0) * Number(d.tasa));
  if (!(total > 0)) return {};
  const txt = `Factura ${String(d.numero)}${d.ncf ? ` — NCF ${String(d.ncf)}` : ''} — ${String(d.cliente_nombre)} (lote de reclamos ARS)`.slice(0, 250);
  const numero = await siguienteNumero(dia.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: dia.id, fecha: String(d.f), periodo: per.id, ref: `venta:${d.id}`, desc: txt, monto: total, uid },
    [{ cuenta: cxc, debe: total, haber: 0, desc: txt }, { cuenta: ars, debe: 0, haber: total, desc: txt }]);
  await ej(`UPDATE ventas.documentos SET asiento_id = :aid WHERE id = :id`, { aid, id: d.id }, c);
  return { numero };
}
