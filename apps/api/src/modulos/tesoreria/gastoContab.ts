import { ej, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { fechaTxt, nuevoAsiento, periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';
import { hoyRd } from '../agenda/comun';
import { T, TURNO_CAJA, dinero, err, r2 } from './comun';

/**
 * Contabilidad del gasto pagado (includes/contab-gastos.php del CRM, igual regla): pagado → descuenta la caja / el banco,
 * deja el movimiento y crea el asiento (Debe gasto [+ ITBIS en compras] · Haber caja/banco). Anular, borrar, volver a
 * pendiente o cambiarle algo contable → se revierte (en período cerrado, con un asiento de reversa de hoy) y, si sigue
 * pagado, se vuelve a postear. Todo en la transacción de quien llama.
 */
type G = Record<string, unknown>;
export const leerGasto = (c: Cliente, id: number, bloquear = false) => uno<G>(`SELECT *, fecha::text AS f FROM contabilidad.gastos WHERE id = :id${bloquear ? ' FOR UPDATE' : ''}`, { id }, c);

export async function mover(c: Cliente, tipo: 'caja' | 'banco', id: number, delta: number, fecha: string, desc: string, concepto: number | null, uid: number, asiento: number | null) {
  await ej(`UPDATE ${T[tipo].tabla} SET saldo_actual = coalesce(saldo_actual, 0) + :d WHERE id = :id`, { d: delta, id }, c);
  if (tipo === 'caja') await ej(`INSERT INTO contabilidad.caja_chica_movimientos (caja_chica_id, tipo, concepto_id, monto, fecha, descripcion, creado_por, creado_en, origen, asiento_id, caja_sesion_id)
      VALUES (:id, :t, :con, :m, :f, :d, :u, now(), 'auto', :a, ${TURNO_CAJA})`, { id, t: delta < 0 ? 'gasto' : 'ingreso', con: concepto, m: Math.abs(delta), f: fecha, d: desc.slice(0, 250), u: uid, a: asiento }, c);
  else await ej(`INSERT INTO contabilidad.banco_movimientos (banco_id, tipo, fecha, monto, descripcion, referencia, conciliado, creado_por, creado_en, origen, asiento_id)
      VALUES (:id, :t, :f, :m, :d, :r, false, :u, now(), 'auto', :a)`, { id, t: delta < 0 ? 'retiro' : 'deposito', f: fecha, m: Math.abs(delta), d: desc.slice(0, 250), r: desc.slice(0, 120), u: uid, a: asiento }, c);
}

export async function postearGasto(c: Cliente, g: G, uid: number, permitirHoy: boolean) {
  const id = Number(g.id), total = r2(Number(g.total) || 0), itbis = r2(Number(g.itbis_monto) || 0);
  if (!(total > 0)) throw err('El total del gasto debe ser mayor que cero.');
  const tipo = g.pago_origen_tipo === 'caja' ? 'caja' : g.pago_origen_tipo === 'banco' ? 'banco' : null, oid = Number(g.pago_origen_id) || 0;
  if (!tipo || !oid) throw err('Elige de dónde salió el dinero (caja chica o banco) para marcar el gasto como pagado.');
  const o = await uno<{ nombre: string; saldo: number; cta: number | null }>(`SELECT ${T[tipo].nombre} AS nombre, coalesce(b.saldo_actual, 0)::float AS saldo, b.cuenta_contable_id::int AS cta
    FROM ${T[tipo].tabla} b WHERE b.id = :oid AND b.deleted_at IS NULL AND coalesce(b.estatus, 'activo') <> 'eliminado' FOR UPDATE`, { oid }, c);
  if (!o) throw err(`La ${tipo === 'caja' ? 'caja chica' : 'cuenta de banco'} elegida ya no existe.`);
  if (!o.cta) throw err(`«${o.nombre}» no tiene cuenta contable: edítala en Tesorería.`);
  if (tipo === 'caja' && o.saldo + 0.004 < total) throw err(`La caja «${o.nombre}» tiene ${dinero(o.saldo)} y el gasto es de ${dinero(total)}. Repón la caja o elige otra cuenta.`);
  const con = g.concepto_id ? await uno<{ nombre: string; cta: number | null }>(`SELECT nombre, cuenta_id::int AS cta FROM contabilidad.conceptos WHERE id = :id`, { id: g.concepto_id }, c) : null;
  const cta = Number(g.cuenta_id) || con?.cta || (await cfgNum('cuenta_gastos_defecto_id', 0, 0, 1e12));
  if (!cta) throw err(`Elige la cuenta contable del gasto${con ? ` (o asígnale una cuenta al concepto «${con.nombre}»)` : ''}, o pon una «Cuenta de gastos general» en Contabilidad › Ajustes.`);
  const did = await cfgNum('diario_gastos_id', 0, 0, 1e12), d = did ? await uno<{ codigo: string }>(`SELECT codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c) : null;
  if (!d) throw err('Falta elegir el «Diario de gastos» en Contabilidad › Ajustes.');
  let fecha = String(g.f ?? g.fecha).slice(0, 10), per = await periodoDe(fecha, c), nota = '';
  if (per.cerrado && permitirHoy) { const hoy = hoyRd(), ph = await periodoDe(hoy, c); if (!ph.cerrado) { nota = ` (gasto del ${fechaTxt(fecha)}, período cerrado: contabilizado el ${fechaTxt(hoy)})`; fecha = hoy; per = ph; } }
  if (per.cerrado) throw err(`El período ${per.nombre || 'de esa fecha'} está cerrado. Cambia la fecha del gasto o reabre el período.`);
  const ctaItbis = await cfgNum('cuenta_itbis_compras_id', 0, 0, 1e12);
  const lineas = itbis > 0 && ctaItbis && itbis < total ? [{ cuenta: cta, debe: r2(total - itbis), haber: 0 }, { cuenta: ctaItbis, debe: itbis, haber: 0 }] : [{ cuenta: cta, debe: total, haber: 0 }];
  lineas.push({ cuenta: o.cta, debe: 0, haber: total });
  const prov = String(g.proveedor ?? '').trim();
  const desc = `Gasto #${id}${prov ? ` — ${prov}` : ''}${con ? ` — ${con.nombre}` : ''}${g.ncf ? ` — NCF ${String(g.ncf)}` : ''}${nota}`.slice(0, 250);
  const numero = await siguienteNumero(d.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: did, fecha, periodo: per.id, ref: `gasto:${id}`, desc, monto: total, uid }, lineas.map((l) => ({ ...l, desc })));
  if (g.centro_costo_id || g.concepto_id) await ej(`UPDATE contabilidad.asientos SET concepto_id = :con, centro_costo_id = :cc WHERE id = :aid`, { con: g.concepto_id ?? null, cc: g.centro_costo_id ?? null, aid }, c);
  await mover(c, tipo, oid, -total, fecha, `Pago de gasto #${id}${prov ? ` — ${prov}` : ''}`, (g.concepto_id as number) ?? null, uid, aid);
  await ej(`UPDATE contabilidad.gastos SET asiento_id = :aid WHERE id = :id`, { aid, id }, c);
  return numero;
}

export async function reversarGasto(c: Cliente, g: G, uid: number, motivo: string) {
  const aid = Number(g.asiento_id) || 0;
  if (!aid) return;
  const r = await revertirAsiento(c, aid, motivo, uid);
  const tipo = g.pago_origen_tipo === 'caja' ? 'caja' : g.pago_origen_tipo === 'banco' ? 'banco' : null, oid = Number(g.pago_origen_id) || 0;
  if (r && tipo && oid) await mover(c, tipo, oid, r.monto, hoyRd(), `Reversión gasto #${String(g.id)} — ${motivo}`, (g.concepto_id as number) ?? null, uid, null);
  await ej(`UPDATE contabilidad.gastos SET asiento_id = NULL WHERE id = :id`, { id: g.id }, c);
}

/** Deja el gasto contablemente al día tras crearlo, editarlo, anularlo, borrarlo o restaurarlo (cgSincronizar). */
export async function sincronizarGasto(c: Cliente, id: number, uid: number, antes: G | null): Promise<string> {
  const g = await leerGasto(c, id, true);
  if (!g) return '';
  const deseado = (g.estatus ?? 'activo') === 'activo' && !g.deleted_at && g.estado === 'pagado';
  let posteado = !!g.asiento_id, msg = '';
  if (posteado) {
    const base = antes ?? g;
    const cambio = ['total', 'itbis_monto', 'cuenta_id', 'concepto_id', 'centro_costo_id', 'f', 'pago_origen_tipo', 'pago_origen_id'].some((k) => String(base[k] ?? '') !== String(g[k] ?? ''));
    if (!deseado || cambio) {
      const motivo = !deseado ? (g.estado === 'anulado' ? 'gasto anulado' : g.deleted_at || g.estatus === 'eliminado' ? 'gasto enviado a la papelera' : 'gasto ya no está pagado') : 'gasto editado';
      await reversarGasto(c, { ...base, id, asiento_id: g.asiento_id }, uid, motivo);
      posteado = false;
      msg = deseado ? 'Se actualizó el asiento.' : 'Se revirtió el pago: el dinero volvió a la caja o al banco.';
    }
  }
  // Pagados heredados del CRM sin caja ni asiento: se editan sin descontar otra vez
  const heredado = !!antes && antes.estado === 'pagado' && !antes.asiento_id && !antes.pago_origen_tipo && !g.pago_origen_tipo;
  if (deseado && !posteado && !heredado) { const n = await postearGasto(c, g, uid, !!antes); msg ||= `Se descontó ${g.pago_origen_tipo === 'caja' ? 'de la caja' : 'del banco'} y se creó el asiento ${n}.`; }
  return msg;
}
