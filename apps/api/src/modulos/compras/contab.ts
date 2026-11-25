import { ej, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';
import { r2 } from '../tesoreria/comun';

/**
 * Asientos de Compras (fin-7c1). Registrar la factura: Debe gasto (+ ITBIS adelantable aparte si no va al costo) ·
 * Haber Proveedores por pagar (lo que se le debe) + ITBIS y ISR retenidos (lo que se le debe a la DGII). Pagar: Debe
 * Proveedores · Haber caja/banco. Las cuentas salen de Configuraciones › Finanzas › Compras; si falta alguna, la factura
 * se guarda igual, sin asiento, y se avisa (no se inventan cuentas). Todo en la transacción de quien llama.
 */
type F = Record<string, unknown>;
export interface CuentasCompras { cxp: number; retItbis: number; retIsr: number; itbis: number; gastos: number; diario: { id: number; codigo: string } | null }

export async function cuentasCompras(c?: Cliente): Promise<CuentasCompras> {
  const did = (await cfgNum('cmp_diario_id', 0, 0, 1e12)) || (await cfgNum('diario_gastos_id', 0, 0, 1e12));
  return {
    cxp: await cfgNum('cmp_cuenta_cxp_id', 0, 0, 1e12), retItbis: await cfgNum('cmp_cuenta_ret_itbis_id', 0, 0, 1e12), retIsr: await cfgNum('cmp_cuenta_ret_isr_id', 0, 0, 1e12),
    itbis: await cfgNum('cuenta_itbis_compras_id', 0, 0, 1e12), gastos: await cfgNum('cuenta_gastos_defecto_id', 0, 0, 1e12),
    diario: did ? (await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c)) ?? null : null,
  };
}

/** Crea el asiento de la factura; devuelve el número o el aviso de por qué no se pudo. */
export async function asentarFactura(c: Cliente, f: F, uid: number): Promise<{ numero?: string; aviso?: string }> {
  const k = await cuentasCompras(c), id = Number(f.id);
  if (!k.diario || !k.cxp) return { aviso: 'Sin asiento: falta elegir el diario y la cuenta de Proveedores en Configuraciones › Finanzas › Compras.' };
  const itbis = r2(Number(f.itbis)), retI = r2(Number(f.itbis_retenido)), retR = r2(Number(f.isr_retenido)), aPagar = r2(Number(f.a_pagar)), total = r2(Number(f.total));
  if ((retI > 0 && !k.retItbis) || (retR > 0 && !k.retIsr)) return { aviso: 'Sin asiento: falta la cuenta de ITBIS o ISR retenido en Configuraciones › Finanzas › Compras.' };
  const con = f.concepto_id ? await uno<{ cta: number | null }>(`SELECT cuenta_id::int AS cta FROM contabilidad.conceptos WHERE id = :id`, { id: f.concepto_id }, c) : null;
  const gasto = Number(f.cuenta_id) || con?.cta || k.gastos;
  if (!gasto) return { aviso: 'Sin asiento: elige la cuenta del gasto (o una «Cuenta de gastos general» en Contabilidad).' };
  const per = await periodoDe(String(f.f ?? f.fecha).slice(0, 10), c);
  if (per.cerrado) return { aviso: `Sin asiento: el período ${per.nombre} está cerrado.` };
  const aparte = !f.itbis_costo && itbis > 0 && k.itbis;
  const desc = `Compra ${String(f.numero)} — ${String(f.proveedor)}${f.ncf ? ` — NCF ${String(f.ncf)}` : ''}`.slice(0, 250);
  const lin = [{ cuenta: gasto, debe: r2(total - (aparte ? itbis : 0)), haber: 0 }];
  if (aparte) lin.push({ cuenta: k.itbis, debe: itbis, haber: 0 });
  lin.push({ cuenta: k.cxp, debe: 0, haber: aPagar });
  if (retI > 0) lin.push({ cuenta: k.retItbis, debe: 0, haber: retI });
  if (retR > 0) lin.push({ cuenta: k.retIsr, debe: 0, haber: retR });
  const numero = await siguienteNumero(k.diario.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: k.diario.id, fecha: String(f.f ?? f.fecha).slice(0, 10), periodo: per.id, ref: `compra:${id}`, desc, monto: total, uid }, lin.filter((l) => l.debe || l.haber).map((l) => ({ ...l, desc })));
  if (f.centro_costo_id || f.concepto_id) await ej(`UPDATE contabilidad.asientos SET concepto_id = :con, centro_costo_id = :cc WHERE id = :aid`, { con: f.concepto_id ?? null, cc: f.centro_costo_id ?? null, aid }, c);
  await ej(`UPDATE compras.facturas SET asiento_id = :aid WHERE id = :id`, { aid, id }, c);
  return { numero };
}

export async function desasentarFactura(c: Cliente, f: F, uid: number, motivo: string) {
  if (!f.asiento_id) return;
  await revertirAsiento(c, Number(f.asiento_id), motivo, uid);
  await ej(`UPDATE compras.facturas SET asiento_id = NULL WHERE id = :id`, { id: f.id }, c);
}

/** Asiento del pago (solo si la factura tiene el suyo: así la cuenta de Proveedores cuadra). */
export async function asentarPago(c: Cliente, f: F, p: { id: number; fecha: string; monto: number; cta: number; origen: string }, uid: number): Promise<number | null> {
  const k = await cuentasCompras(c);
  if (!f.asiento_id || !k.cxp || !k.diario) return null;
  const per = await periodoDe(p.fecha, c);
  if (per.cerrado) return null;
  const desc = `Pago de compra ${String(f.numero)} — ${String(f.proveedor)} (${p.origen})`.slice(0, 250);
  const numero = await siguienteNumero(k.diario.codigo, c);
  return nuevoAsiento(c, { numero, diario: k.diario.id, fecha: p.fecha, periodo: per.id, ref: `pago_compra:${p.id}`, desc, monto: p.monto, uid },
    [{ cuenta: k.cxp, debe: p.monto, haber: 0, desc }, { cuenta: p.cta, debe: 0, haber: p.monto, desc }]);
}
