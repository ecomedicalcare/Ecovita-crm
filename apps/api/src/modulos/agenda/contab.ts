import { anularPagoCita } from './pagosTurno';
import { redondear2 } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { err, hoyRd } from './comun';

/**
 * Contabilidad de la Agenda (postearAsientoCita, cancelarAsientoDeCita, cgRevertirAsiento y contabPeriodoDe del CRM).
 * El cobro de una cita genera un asiento confirmado: débito a la cuenta contable de la caja/banco, crédito a la cuenta de
 * venta del ítem; suma al saldo de la caja/banco y deja el movimiento visible en su lista. Períodos cerrados: nunca se
 * reabren ni se tocan — el asiento va con fecha de hoy y una nota; si hoy también está cerrado, no se contabiliza.
 */
type Fila = Record<string, unknown>;
export interface Periodo { id: number | null; nombre: string; cerrado: boolean; estado: 'abierto' | 'cerrado' | 'sin_periodo' | 'sin_definir' }
export interface Posteo { generado: boolean; asiento_id: number | null; periodo_ajustado: boolean; motivo: string | null; numero: string | null }
const fallo = (motivo: string | null): Posteo => ({ generado: false, asiento_id: null, periodo_ajustado: false, motivo, numero: null });
export const fechaTxt = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const vivo = `deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado'`;

/** El destino del dinero de una cita: caja o banco con su id (en PostgreSQL son dos columnas). */
export function destino(c: Fila): { tipo: 'caja' | 'banco'; id: number } | null {
  const tipo = c.cuenta_destino_tipo === 'caja' ? 'caja' : c.cuenta_destino_tipo === 'banco' ? 'banco' : null;
  const id = Number(tipo === 'caja' ? c.caja_destino_id : c.banco_destino_id) || 0;
  return tipo && id ? { tipo, id } : null;
}
const TABLA = { caja: 'contabilidad.caja_chica', banco: 'contabilidad.bancos' } as const;

/** Período contable (y año fiscal) de una fecha. Sin ningún período creado, nada se bloquea. */
export async function periodoDe(fecha: string, c?: Cliente): Promise<Periodo> {
  const p = await uno<Fila>(`SELECT id, nombre, estado, periodo_fiscal_id FROM contabilidad.periodos_contables
      WHERE :f::date BETWEEN fecha_inicio AND fecha_fin AND ${vivo}
      ORDER BY (estado <> 'abierto') DESC, (fecha_fin - fecha_inicio), id DESC LIMIT 1`, { f: fecha }, c);
  const f = (p?.periodo_fiscal_id ? await uno<Fila>(`SELECT nombre, estado FROM contabilidad.periodos_fiscales WHERE id = :id AND ${vivo}`, { id: p.periodo_fiscal_id }, c) : null)
    ?? await uno<Fila>(`SELECT nombre, estado FROM contabilidad.periodos_fiscales WHERE :f::date BETWEEN fecha_inicio AND fecha_fin AND ${vivo}
      ORDER BY (estado <> 'abierto') DESC, id DESC LIMIT 1`, { f: fecha }, c);
  let nombre = p ? String(p.nombre ?? '') : '';
  let cerrado = !!p && p.estado !== 'abierto';
  if (!cerrado && f && f.estado !== 'abierto') { cerrado = true; nombre ||= String(f.nombre ?? ''); }
  if (cerrado) return { id: p ? Number(p.id) : null, nombre, cerrado, estado: 'cerrado' };
  if (p) return { id: Number(p.id), nombre, cerrado, estado: 'abierto' };
  const hay = await uno(`SELECT 1 FROM contabilidad.periodos_contables WHERE ${vivo} UNION ALL SELECT 1 FROM contabilidad.periodos_fiscales WHERE ${vivo} LIMIT 1`, {}, c);
  return { id: null, nombre, cerrado: false, estado: hay ? 'sin_periodo' : 'sin_definir' };
}

/** Siguiente número libre de un diario (PREFIJO-00001): el más alto + 1, con candado para que dos cobros no lo repitan. */
export async function siguienteNumero(prefijo: string, c: Cliente): Promise<string> {
  const pre = prefijo.replace(/[^A-Za-z0-9]/g, '') || 'AS';
  await c.query('SELECT pg_advisory_xact_lock(4202, hashtext($1))', [pre]);
  const r = await uno<{ n: number }>(`SELECT coalesce(max(nullif(regexp_replace(split_part(numero, '-', 2), '\\D', '', 'g'), '')::bigint), 0) + 1 AS n
      FROM contabilidad.asientos WHERE numero LIKE :l`, { l: `${pre}-%` }, c);
  return `${pre}-${String(r?.n ?? 1).padStart(5, '0')}`;
}

export async function nuevoAsiento(c: Cliente, a: { numero: string; diario: number | null; fecha: string; periodo: number | null; ref: string; desc: string; monto: number; uid: number },
  lineas: { cuenta: number; desc: string; debe: number; haber: number }[]): Promise<number> {
  const id = Number((await uno<{ id: number }>(`INSERT INTO contabilidad.asientos (numero, diario_id, fecha, periodo_contable_id, referencia, descripcion, total_debe, total_haber, estado, creado_por, creado_en)
      VALUES (:n, :d, :f, :p, :r, :t, :m, :m, 'confirmado', :u, now()) RETURNING id`, { n: a.numero, d: a.diario, f: a.fecha, p: a.periodo, r: a.ref, t: a.desc.slice(0, 500), m: a.monto, u: a.uid }, c))!.id);
  for (const [o, l] of lineas.entries())
    await ej(`INSERT INTO contabilidad.asientos_detalle (asiento_id, cuenta_id, descripcion, debe, haber, orden) VALUES (:a, :c, :t, :d, :h, :o)`,
      { a: id, c: l.cuenta, t: l.desc.slice(0, 250), d: l.debe, h: l.haber, o }, c);
  return id;
}

/** Movimiento en la caja/banco (entrada o salida) y su saldo. */
async function movimiento(c: Cliente, d: { tipo: 'caja' | 'banco'; id: number }, entra: boolean, monto: number, fecha: string, desc: string, uid: number, asiento: number | null, ref: string) {
  await ej(`UPDATE ${TABLA[d.tipo]} SET saldo_actual = coalesce(saldo_actual, 0) ${entra ? '+' : '-'} :m WHERE id = :id`, { m: monto, id: d.id }, c);
  if (d.tipo === 'caja')
    await ej(`INSERT INTO contabilidad.caja_chica_movimientos (caja_chica_id, tipo, monto, fecha, descripcion, creado_por, creado_en, asiento_id, origen)
        VALUES (:id, :t, :m, :f, :d, :u, now(), :a, 'auto')`, { id: d.id, t: entra ? 'ingreso' : 'gasto', m: monto, f: fecha, d: desc, u: uid, a: asiento }, c);
  else
    await ej(`INSERT INTO contabilidad.banco_movimientos (banco_id, tipo, fecha, monto, descripcion, referencia, conciliado, creado_por, creado_en, asiento_id, origen)
        VALUES (:id, :t, :f, :m, :d, :r, false, :u, now(), :a, 'auto')`, { id: d.id, t: entra ? 'deposito' : 'retiro', f: fecha, m: monto, d: desc, r: ref, u: uid, a: asiento }, c);
}

/** Asiento del cobro de una cita, dentro de la transacción de quien llama. Si falta configuración, dice exactamente qué. */
export async function postearAsiento(c: Cliente, citaId: number, uid: number, opc: { nota?: string; monto?: number } = {}): Promise<Posteo> {
  const cita = await uno<Fila>(`SELECT * FROM agenda.citas WHERE id = :id`, { id: citaId }, c);
  if (!cita) return fallo('Cita no encontrada');
  if (cita.asiento_id && (await uno<Fila>(`SELECT 1 FROM contabilidad.asientos WHERE id = :a AND estado = 'confirmado' AND deleted_at IS NULL`, { a: cita.asiento_id }, c)))
    return { generado: true, asiento_id: Number(cita.asiento_id), periodo_ajustado: false, motivo: null, numero: null };
  if (!cita.item_id || !(Number(cita.costo_final) > 0)) return fallo(null);
  const d = destino(cita);
  if (!d) return fallo(null);
  const item = await uno<Fila>('SELECT nombre, cuenta_venta_id FROM finanzas.items WHERE id = :i', { i: cita.item_id }, c);
  if (!item?.cuenta_venta_id) return fallo(`El ítem «${String(item?.nombre ?? `#${String(cita.item_id)}`)}» no tiene «Cuenta de venta» asignada (Ítems → editar ese ítem)`);
  const cta = await uno<Fila>(`SELECT cuenta_contable_id, ${d.tipo === 'caja' ? 'nombre' : 'nombre_banco'} AS nombre FROM ${TABLA[d.tipo]} WHERE id = :id`, { id: d.id }, c);
  const lbl = d.tipo === 'caja' ? 'Caja chica' : 'Banco';
  if (!cta?.cuenta_contable_id) return fallo(`${lbl} «${String(cta?.nombre ?? `#${d.id}`)}» no tiene «Cuenta contable» asignada (Contabilidad → ${lbl} → editar)`);
  const diario = await cfgNum(d.tipo === 'caja' ? 'diario_ingresos_caja_id' : 'diario_ingresos_banco_id', 0, 0, Number.MAX_SAFE_INTEGER);
  if (!diario) return fallo(`Falta elegir el «Diario para pagos por ${lbl}» en Configuración → Horarios`);

  const monto = redondear2(opc.monto && opc.monto > 0 ? opc.monto : Number(cita.costo_final));
  let fecha = String(cita.fecha_txt ?? '').slice(0, 10) || (await uno<{ f: string }>(`SELECT to_char(fecha, 'YYYY-MM-DD') AS f FROM agenda.citas WHERE id = :id`, { id: citaId }, c))!.f;
  let desc = `Ingreso por cita #${citaId} — ${String(cita.nombre ?? '')} — ${String(cita.estudio ?? '')}${opc.nota ? ` · ${opc.nota}` : ''}`;
  let per = await periodoDe(fecha, c);
  let ajustado = false;
  if (per.cerrado) {
    const hoy = hoyRd();
    const perH = await periodoDe(hoy, c);
    if (perH.cerrado) return fallo(`El período de la cita («${per.nombre}») y el de hoy («${perH.nombre}») están cerrados: pide que abran el período actual en Contabilidad → Períodos`);
    desc += ` [Servicio del ${fechaTxt(fecha)}: su período «${per.nombre}» está cerrado; contabilizado el ${fechaTxt(hoy)}]`;
    fecha = hoy; per = perH; ajustado = true;
  }
  const pre = (await uno<{ codigo: string }>('SELECT codigo FROM contabilidad.diarios WHERE id = :d', { d: diario }, c))?.codigo ?? 'AS';
  const numero = await siguienteNumero(pre, c);
  const aid = await nuevoAsiento(c, { numero, diario, fecha, periodo: per.id, ref: `cita:${citaId}`, desc, monto, uid },
    [{ cuenta: Number(cta.cuenta_contable_id), desc, debe: monto, haber: 0 }, { cuenta: Number(item.cuenta_venta_id), desc, debe: 0, haber: monto }]);
  await movimiento(c, d, true, monto, fecha, desc, uid, aid, `Asiento ${numero}`);
  await ej('UPDATE agenda.citas SET asiento_id = :a WHERE id = :id', { a: aid, id: citaId }, c);
  return { generado: true, asiento_id: aid, periodo_ajustado: ajustado, motivo: null, numero };
}

/**
 * Deshace el asiento confirmado de una cita. Período abierto → se cancela con nota («cancelado»). Período cerrado → asiento
 * de reversa con fecha de hoy («revertido»); si hoy también está cerrado, error y quien llama no cambia nada. Saca el
 * dinero de la caja/banco (la salida lleva fechaMov o la de hoy). '' = no había asiento confirmado.
 */
export async function cancelarAsientoDeCita(c: Cliente, cita: Fila, motivo: string, uid: number, fechaMov?: string | null): Promise<'' | 'cancelado' | 'revertido'> {
  if (!cita.asiento_id) return '';
  const r = await revertirAsiento(c, Number(cita.asiento_id), motivo, uid);
  if (!r) return '';
  const { como, monto: total } = r;
  const m = motivo.trim().slice(0, 120);
  if (como === 'revertido') fechaMov = null;
  const a = { total_debe: total };
  const d = destino(cita);
  const monto = Number(a.total_debe) || Number(cita.costo_final) || 0;
  if (d && monto > 0) {
    const desc = `Reversión cita #${String(cita.id)} — ${m}`;
    await movimiento(c, d, false, monto, fechaMov && /^\d{4}-\d{2}-\d{2}$/.test(fechaMov) ? fechaMov : hoyRd(), desc, uid, null, desc);
  }
  return como;
}

/**
 * Deshace un asiento confirmado (cgRevertirAsiento del CRM). Período abierto → se cancela con nota; cerrado → asiento de
 * reversa con fecha de hoy (si hoy también está cerrado, error). null = no había asiento confirmado. Lo usan la Agenda y Gastos.
 */
export async function revertirAsiento(c: Cliente, aid: number, motivo: string, uid: number): Promise<{ como: 'cancelado' | 'revertido'; monto: number; numero: string } | null> {
  const a = await uno<Fila>(`SELECT *, to_char(fecha, 'YYYY-MM-DD') AS f FROM contabilidad.asientos WHERE id = :a FOR UPDATE`, { a: aid }, c);
  if (!a || a.estado !== 'confirmado') return null;
  const m = motivo.trim().slice(0, 120), per = await periodoDe(String(a.f), c);
  if (!per.cerrado) {
    await ej(`UPDATE contabilidad.asientos SET estado = 'cancelado', descripcion = coalesce(descripcion, '') || :n, actualizado_en = now() WHERE id = :a`, { n: ` [CANCELADO: ${m}]`, a: aid }, c);
    return { como: 'cancelado', monto: Number(a.total_debe), numero: String(a.numero) };
  }
  const ya = await uno<{ numero: string }>(`SELECT numero FROM contabilidad.asientos WHERE referencia = :r AND estado = 'confirmado' AND deleted_at IS NULL`, { r: `reversa:${aid}` }, c);
  if (ya) throw err(`El asiento ${String(a.numero)} ya fue revertido por ${ya.numero}.`, 409, 'periodo');
  const hoy = hoyRd(), perH = await periodoDe(hoy, c);
  if (perH.cerrado) throw err(`El asiento ${String(a.numero)} está en el período cerrado «${per.nombre}» y el período de hoy también está cerrado: no hay dónde registrar la reversa. Abre el período actual.`, 409, 'periodo');
  const pre = a.diario_id ? (await uno<{ codigo: string }>('SELECT codigo FROM contabilidad.diarios WHERE id = :d', { d: a.diario_id }, c))?.codigo ?? 'AS' : 'AS';
  const numero = await siguienteNumero(pre, c);
  const lineas = await sel<Fila>('SELECT cuenta_id, descripcion, debe, haber FROM contabilidad.asientos_detalle WHERE asiento_id = :a AND deleted_at IS NULL ORDER BY orden, id', { a: aid }, c);
  await nuevoAsiento(c, { numero, diario: a.diario_id ? Number(a.diario_id) : null, fecha: hoy, periodo: perH.id, ref: `reversa:${aid}`,
    desc: `Reversa de ${String(a.numero)} (período cerrado «${per.nombre}») — ${m}`, monto: Number(a.total_debe), uid },
  lineas.map((l) => ({ cuenta: Number(l.cuenta_id), desc: `Reversa · ${String(l.descripcion ?? '')}`, debe: Number(l.haber), haber: Number(l.debe) })));
  await ej(`UPDATE contabilidad.asientos SET descripcion = coalesce(descripcion, '') || :n WHERE id = :a`, { n: ` [REVERTIDO por ${numero} · ${m}]`, a: aid }, c);
  return { como: 'revertido', monto: Number(a.total_debe), numero };
}

/**
 * Quita el cobro de una cita, dentro de la transacción de quien llama: cancela su asiento (o lo revierte si el período está
 * cerrado), saca el dinero de la caja chica o del banco y limpia el cobro. Lo usan «Anular cobro» de la Agenda y, para que
 * anular vaya en un solo sentido (flu-1, H3), «Anular cobro» de Ventas en una factura que vino de la cita.
 */
export async function quitarCobroCita(c: Cliente, cita: Fila, motivo: string, uid: number) {
  await cancelarAsientoDeCita(c, cita, motivo, uid);
  await anularPagoCita(c, Number(cita.id), uid); // ag-2b / H1: sale del turno (o devolución en el abierto)
  await ej(`UPDATE agenda.citas SET metodo_pago_id = NULL, cuenta_destino_tipo = NULL, caja_destino_id = NULL, banco_destino_id = NULL, asiento_id = NULL,
      pagado_at = NULL, pagado_por = NULL, monto_pagado = NULL, fecha_actualizacion = now() WHERE id = :id`, { id: cita.id }, c);
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, comentario, fecha_cambio) VALUES (:c, :u, 'anular_cobro', :t, now())`, { c: cita.id, u: uid, t: motivo }, c);
}
