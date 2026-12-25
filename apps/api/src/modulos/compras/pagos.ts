import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { periodoDe, revertirAsiento } from '../agenda/contab';
import { hoyRd } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { T, dinero, err, exigir, r2, s, type Quien } from '../tesoreria/comun';
import { mover } from '../tesoreria/gastoContab';
import { asentarPago } from './contab';

/**
 * Pagos de una factura de compra (fin-7c1): parciales o total, desde una caja chica (que no quede en negativo) o un banco;
 * descuentan el saldo, dejan el movimiento y, si la factura está contabilizada, su asiento (Proveedores contra caja/banco).
 * Anular un pago devuelve el dinero y revierte su asiento. El estado (por pagar / parcial / pagada) se recalcula solo.
 */
async function recalcular(c: Cliente, id: number) {
  await ej(`UPDATE compras.facturas f SET pagado = x.p, estado = CASE WHEN x.p <= 0 THEN 'pendiente' WHEN x.p + 0.004 >= f.a_pagar THEN 'pagada' ELSE 'parcial' END
    FROM (SELECT coalesce(sum(monto), 0) AS p FROM compras.pagos WHERE factura_id = :id AND NOT anulado) x WHERE f.id = :id AND f.estado <> 'anulada'`, { id }, c);
  // hon-3b (L10): la liquidación de honorarios de esta compra pasa a «Pagada» cuando queda saldada (y vuelve si se anula un pago)
  await ej(`UPDATE nomina.honorario_liquidaciones l SET estado = CASE WHEN f.estado = 'pagada' THEN 'pagada' ELSE 'aprobada' END,
      pagada_en = CASE WHEN f.estado = 'pagada' THEN coalesce(l.pagada_en, now()) END
    FROM compras.facturas f WHERE f.id = :id AND l.compra_id = f.id AND l.estado IN ('aprobada', 'pagada') AND l.deleted_at IS NULL`, { id }, c);
}

export interface PagoNuevo { monto: number; fecha: string; ot: 'caja' | 'banco'; oi: number; forma: string; ref: string | null }

/**
 * El pago dentro de la transacción de quien llama (Compras o la liquidación de honorarios, hon-3b): valida saldo, fecha,
 * caja o banco; deja el pago, su asiento, el movimiento y el estado nuevo. Sin permisos: los revisa quien llama.
 */
export async function registrarPagoCompra(c: Cliente, uid: number, id: number, x: PagoNuevo) {
  const { monto, fecha, ot, oi, forma, ref } = x;
  if (!(monto > 0)) throw err('Escribe el monto del pago.');
  if (fecha > hoyRd()) throw err('La fecha del pago no puede ser futura.');
  if ((await periodoDe(fecha, c)).cerrado) throw err('El período de esa fecha está cerrado.');
  const f = await uno<Record<string, unknown>>(`SELECT *, fecha::text AS f FROM compras.facturas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
  if (!f) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
  if (!['pendiente', 'parcial'].includes(String(f.estado))) throw err('Esa factura no tiene saldo por pagar.');
  const saldo = r2(Number(f.a_pagar) - Number(f.pagado));
  if (monto > saldo + 0.004) throw err(`El pago (${dinero(monto)}) es mayor que el saldo (${dinero(saldo)}).`);
  if (fecha < String(f.f)) throw err('El pago no puede ser antes de la fecha de la factura.');
  const o = await uno<{ nombre: string; saldo: number; cta: number | null }>(`SELECT ${T[ot].nombre} AS nombre, coalesce(b.saldo_actual, 0)::float AS saldo, b.cuenta_contable_id::int AS cta
    FROM ${T[ot].tabla} b WHERE b.id = :oi AND b.deleted_at IS NULL AND coalesce(b.estatus, 'activo') = 'activo' FOR UPDATE`, { oi }, c);
  if (!o) throw err(`La ${ot === 'caja' ? 'caja chica' : 'cuenta de banco'} elegida ya no existe o está inactiva.`);
  if (ot === 'caja' && o.saldo + 0.004 < monto) throw err(`La caja «${o.nombre}» tiene ${dinero(o.saldo)}: no alcanza para ${dinero(monto)}.`);
  if (f.asiento_id && !o.cta) throw err(`«${o.nombre}» no tiene cuenta contable: edítala en Tesorería.`);
  const pid = (await uno<{ id: number }>(`INSERT INTO compras.pagos (factura_id, fecha, monto, origen_tipo, origen_id, forma, referencia, creado_por)
    VALUES (:id, :fecha, :monto, :ot, :oi, :forma, :ref, :u) RETURNING id::int AS id`, { id, fecha, monto, ot, oi, forma, ref, u: uid }, c))!.id;
  const aid = o.cta ? await asentarPago(c, f, { id: pid, fecha, monto, cta: o.cta, origen: o.nombre }, uid) : null;
  if (aid) await ej(`UPDATE compras.pagos SET asiento_id = :aid WHERE id = :pid`, { aid, pid }, c);
  await mover(c, ot, oi, -monto, fecha, `Pago de compra ${String(f.numero)} — ${String(f.proveedor)}`, (f.concepto_id as number) ?? null, uid, aid);
  await recalcular(c, id);
  return { pid, numero: String(f.numero), prov: String(f.proveedor), origen: o.nombre, asiento: !!aid, saldo: r2(saldo - monto) };
}

export async function pagarCompra(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para pagar compras.');
  const id = Number(i.id) || 0, monto = r2(Number(i.monto) || 0), fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : hoyRd();
  const [ot, oi0] = /^(caja|banco):\d+$/.test(s(i.origen)) ? s(i.origen).split(':') : [null, null], oi = Number(oi0) || 0;
  const forma = /^0[1-7]$/.test(s(i.forma)) ? s(i.forma) : ot === 'caja' ? '01' : '02', ref = s(i.referencia).trim().slice(0, 120) || null;
  if (!ot) throw err('Elige de qué caja o banco sale el dinero.');
  const r = await tx((c) => registrarPagoCompra(c, q.uid, id, { monto, fecha, ot: ot as 'caja' | 'banco', oi, forma, ref }));
  await registrarLog(q.uid, 'pagar_compra', 'compras', `Pagó ${dinero(monto)} de la compra ${r.numero} (${r.prov}) desde ${r.origen}`, p, { referencia: id });
  return { mensaje: `Pago registrado: salió de «${r.origen}»${r.asiento ? ' y se creó su asiento' : ''}.${r.saldo > 0 ? ` Queda ${dinero(r.saldo)}.` : ' La factura quedó pagada.'}` };
}

export async function anularPagoCompra(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para anular pagos.');
  const pid = Number(i.pago_id) || 0, motivo = s(i.motivo).trim().slice(0, 300) || 'pago anulado';
  const r = await tx(async (c) => {
    const pg = await uno<Record<string, unknown>>(`SELECT p.*, f.numero, f.proveedor FROM compras.pagos p JOIN compras.facturas f ON f.id = p.factura_id AND f.deleted_at IS NULL WHERE p.id = :pid FOR UPDATE OF p`, { pid }, c);
    if (!pg || pg.anulado) throw err('Ese pago no existe o ya estaba anulado.', 404, 'no_encontrado');
    if (pg.asiento_id) await revertirAsiento(c, Number(pg.asiento_id), `pago de compra anulado: ${motivo}`, q.uid);
    await mover(c, pg.origen_tipo as 'caja' | 'banco', Number(pg.origen_id), r2(Number(pg.monto)), hoyRd(), `Reversión pago de compra ${String(pg.numero)} — ${motivo}`, null, q.uid, null);
    await ej(`UPDATE compras.pagos SET anulado = true, anulado_en = now(), motivo_anulacion = :motivo WHERE id = :pid`, { pid, motivo }, c);
    await recalcular(c, Number(pg.factura_id));
    return { numero: String(pg.numero), monto: r2(Number(pg.monto)), fid: Number(pg.factura_id) };
  });
  await registrarLog(q.uid, 'anular_pago_compra', 'compras', `Anuló un pago de ${dinero(r.monto)} de la compra ${r.numero}: ${motivo}`, p, { referencia: r.fid });
  return { mensaje: `Pago anulado: ${dinero(r.monto)} volvió a la caja o al banco.` };
}
