import { ej, uno, type Cliente } from '@/lib/pg';

/**
 * ag-2c · decisión 1 de Carlos (docs/auditoria/agenda-2-cierre.md): el turno se abre sobre una caja física y todo el
 * efectivo que se cobra en él entra a esa caja y a su saldo (Tesorería › Caja chica). Lo de la Agenda ya entraba; aquí
 * entra lo de Ventas y el POS:
 * - cobro en efectivo → `ingreso` en la caja del turno; anularlo → `gasto` en la caja del turno donde se devuelve;
 *   la devolución en efectivo de una nota de crédito (cobro negativo) → `gasto`.
 * - El movimiento lleva `origen = 'cobro'` y el turno: el cierre ya lo cuenta como efectivo, no como entrada o salida.
 * - Queda enlazado al asiento del cobro (que, con caja física, va a la cuenta contable de esa caja).
 */
export async function efectivoACaja(t: Cliente, cobroId: number, uid: number, anulado = false) {
  const c = await uno<{ monto: number; metodo: string; sesion: number | null; numero: string; asiento: number | null; factura: string; moneda: string }>(`SELECT c.monto::float AS monto, c.metodo,
      (CASE WHEN :an THEN coalesce(c.anulado_caja_sesion_id, c.caja_sesion_id) ELSE c.caja_sesion_id END)::int AS sesion, c.numero, c.asiento_id::int AS asiento,
      coalesce(d.numero, '') AS factura, coalesce(d.moneda, 'DOP') AS moneda FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.id = :id`, { id: cobroId, an: anulado }, t);
  // ag-2e / H7: el efectivo en otra moneda se cuenta aparte; el saldo de la caja va en pesos
  if (!c || c.metodo !== 'efectivo' || c.moneda !== 'DOP' || !c.sesion || !c.monto) return;
  const k = await uno<{ caja: number | null }>(`SELECT caja_chica_id::int AS caja FROM ventas.caja_sesiones WHERE id = :s`, { s: c.sesion }, t);
  if (!k?.caja) return;
  const delta = anulado ? -c.monto : c.monto;
  const desc = anulado ? `Cobro ${c.numero} anulado (factura ${c.factura})` : c.monto < 0 ? `Devolución ${c.numero} (nota de crédito de la factura ${c.factura})` : `Cobro ${c.numero} de la factura ${c.factura}`;
  await ej(`UPDATE contabilidad.caja_chica SET saldo_actual = coalesce(saldo_actual, 0) + :d WHERE id = :k`, { d: delta, k: k.caja }, t);
  await ej(`INSERT INTO contabilidad.caja_chica_movimientos (caja_chica_id, tipo, monto, fecha, descripcion, creado_por, creado_en, origen, asiento_id, caja_sesion_id)
      VALUES (:k, :tipo, :m, (now() AT TIME ZONE 'America/Santo_Domingo')::date, :desc, :u, now(), 'cobro', :a, :s)`,
  { k: k.caja, tipo: delta > 0 ? 'ingreso' : 'gasto', m: Math.abs(delta), desc: desc.slice(0, 250), u: uid, a: anulado ? null : c.asiento, s: c.sesion }, t);
}

/** La cuenta contable de la caja física del turno del cobro (el asiento del efectivo va ahí, no a la cuenta general). */
export async function cuentaCajaDelCobro(t: Cliente, cobroId: number) {
  return (await uno<{ cta: number | null }>(`SELECT k.cuenta_contable_id::int AS cta FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id = c.caja_sesion_id
    JOIN contabilidad.caja_chica k ON k.id = s.caja_chica_id WHERE c.id = :id`, { id: cobroId }, t))?.cta ?? null;
}
