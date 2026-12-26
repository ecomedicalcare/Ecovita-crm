import type { CeldaPulso, DatoPulso } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { HOY } from '../ventas/comun';
import { dinero, exigir, type Quien } from './comun';

/**
 * Pulso financiero (pulso_get de contabilidad.php del CRM, ampliado a Tesorería): las cifras grandes de arriba con sus
 * datos en pastillas. Lo cobrado suma las citas cobradas (agenda) y los recibos de Ventas que no vienen de una cita
 * (la factura de una cita ya está contada en la cita: así no se cuenta dos veces). Gastos = gastos + facturas de compra.
 */
const MES = `date_trunc('month', ${HOY})::date`, ANT = `(date_trunc('month', ${HOY}) - interval '1 month')::date`, ANT_H = `(${HOY} - interval '1 month')::date`;
const VIVA = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
const n = (x: number, uno_: string, varios: string) => `${x} ${x === 1 ? uno_ : varios}`;
const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

type Base = { efectivo: number; bancos: number; cajas_n: number; bancos_n: number; por_pagar: number; pp_n: number; pp_venc: number; por_cobrar: number; pc_n: number; pc_venc: number };
export async function base(): Promise<Base> {
  return (await uno<Base>(`SELECT (SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.caja_chica WHERE ${VIVA})::float AS efectivo,
    (SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.bancos WHERE ${VIVA})::float AS bancos,
    (SELECT count(*)::int FROM contabilidad.caja_chica WHERE ${VIVA}) AS cajas_n, (SELECT count(*)::int FROM contabilidad.bancos WHERE ${VIVA}) AS bancos_n,
    ((SELECT coalesce(sum(total), 0) FROM contabilidad.gastos WHERE ${VIVA} AND estado = 'pendiente')
      + (SELECT coalesce(sum(a_pagar - pagado), 0) FROM compras.facturas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial')))::float AS por_pagar,
    ((SELECT count(*) FROM contabilidad.gastos WHERE ${VIVA} AND estado = 'pendiente') + (SELECT count(*) FROM compras.facturas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial')))::int AS pp_n,
    ((SELECT count(*) FROM contabilidad.gastos WHERE ${VIVA} AND estado = 'pendiente' AND fecha_vencimiento < ${HOY})
      + (SELECT count(*) FROM compras.facturas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial') AND vence < ${HOY}))::int AS pp_venc,
    (SELECT coalesce(sum(total - acreditado - pagado), 0) FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial', 'vencida'))::float AS por_cobrar,
    (SELECT count(*)::int FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial', 'vencida')) AS pc_n,
    (SELECT count(*)::int FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial', 'vencida') AND vence < ${HOY}) AS pc_venc`))!;
}

const disponible = (b: Base): CeldaPulso => ({ clave: 'disponible', etiqueta: 'Disponible hoy', icono: 'wallet', valor: b.efectivo + b.bancos, ruta: '/tesoreria',
  datos: [{ texto: `${n(b.cajas_n, 'caja', 'cajas')} · ${n(b.bancos_n, 'banco', 'bancos')}`, icono: 'link' }, ...(b.efectivo < 0 || b.bancos < 0 ? [{ texto: 'Hay una cuenta en negativo', tono: 'danger' as const }] : [])] });
const porPagar = (b: Base, extra: DatoPulso[] = []): CeldaPulso => ({ clave: 'por_pagar', etiqueta: 'Por pagar', icono: 'hourglass', valor: b.por_pagar, ruta: '/tesoreria?tab=cxp',
  datos: [{ texto: b.pp_n ? n(b.pp_n, 'pendiente', 'pendientes') : 'Al día', tono: b.pp_n ? '' : 'ok' }, ...(b.pp_venc ? [{ texto: `${b.pp_venc} vencido(s)`, tono: 'danger' as const }] : []), ...extra] });
const delta = (p: number | null, subirEsMalo: boolean): DatoPulso[] => (p === null ? [] : [{ texto: `${p > 0 ? '+' : ''}${p}% vs. mes pasado`, icono: p > 0 ? 'trending-up' : 'trending-down',
  tono: p === 0 ? '' : (p > 0) === subirEsMalo ? 'warn' : 'ok' }]);

/** Contabilidad: disponible hoy, cobrado este mes, gastos del mes y por pagar (las 4 del CRM). */
export async function pulsoContab(q: Quien): Promise<CeldaPulso[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const b = await base();
  const COBRO = (desde: string, hasta: string) => `(SELECT coalesce(sum(monto_pagado), 0) FROM agenda.citas WHERE deleted_at IS NULL AND pagado_at IS NOT NULL
      AND (pagado_at AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN ${desde} AND ${hasta})
    + (SELECT coalesce(sum(c.monto), 0) FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.anulado_en IS NULL AND coalesce(d.origen, '') <> 'cita' AND c.fecha BETWEEN ${desde} AND ${hasta})`;
  const GASTO = (desde: string, hasta: string) => `(SELECT coalesce(sum(total), 0) FROM contabilidad.gastos WHERE ${VIVA} AND coalesce(estado, '') <> 'anulado' AND fecha BETWEEN ${desde} AND ${hasta})
    + (SELECT coalesce(sum(total), 0) FROM compras.facturas WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha BETWEEN ${desde} AND ${hasta})`;
  const m = (await uno<{ cobrado: number; cobros: number; hoy: number; gastos: number; gastos_n: number; gastos_ant: number; borradores: number }>(`SELECT
    (${COBRO(MES, HOY)})::float AS cobrado, (${COBRO(HOY, HOY)})::float AS hoy,
    ((SELECT count(*) FROM agenda.citas WHERE deleted_at IS NULL AND pagado_at IS NOT NULL AND (pagado_at AT TIME ZONE 'America/Santo_Domingo')::date >= ${MES})
      + (SELECT count(*) FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.anulado_en IS NULL AND coalesce(d.origen, '') <> 'cita' AND c.fecha >= ${MES}))::int AS cobros,
    (${GASTO(MES, HOY)})::float AS gastos, (${GASTO(ANT, ANT_H)})::float AS gastos_ant,
    ((SELECT count(*) FROM contabilidad.gastos WHERE ${VIVA} AND coalesce(estado, '') <> 'anulado' AND fecha >= ${MES})
      + (SELECT count(*) FROM compras.facturas WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha >= ${MES}))::int AS gastos_n,
    (SELECT count(*)::int FROM contabilidad.asientos WHERE estado = 'borrador' AND deleted_at IS NULL) AS borradores`))!;
  return [disponible(b),
    { clave: 'cobrado', etiqueta: 'Cobrado este mes', icono: 'hand-coins', valor: m.cobrado, ruta: '/ventas',
      datos: [{ texto: n(m.cobros, 'cobro', 'cobros'), icono: 'receipt' }, ...(m.hoy ? [{ texto: `Hoy ${dinero(m.hoy)}`, tono: 'ok' as const }] : [])] },
    { clave: 'gastos', etiqueta: 'Gastos del mes', icono: 'receipt', valor: m.gastos, ruta: '/tesoreria?tab=gastos',
      datos: [{ texto: n(m.gastos_n, 'gasto', 'gastos') }, ...delta(pct(m.gastos, m.gastos_ant), true)] },
    porPagar(b, m.borradores ? [{ texto: `${m.borradores} borrador(es)`, tono: 'warn' }] : [])];
}

/** Tesorería: disponible hoy, entradas y salidas del mes (bancos y cajas) y por pagar con lo que le deben a la clínica. */
export async function pulsoTes(q: Quien): Promise<CeldaPulso[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const b = await base(), SAL = `tipo IN ('gasto', 'retiro', 'cargo')`;
  const MOVS = `(SELECT tipo, monto, fecha FROM contabilidad.banco_movimientos WHERE deleted_at IS NULL UNION ALL SELECT tipo, monto, fecha FROM contabilidad.caja_chica_movimientos WHERE deleted_at IS NULL) m`;
  const f = (await uno<{ ent: number; ent_n: number; ent_hoy: number; sal: number; sal_n: number; sal_ant: number }>(`SELECT
    coalesce(sum(monto) FILTER (WHERE NOT (${SAL}) AND fecha >= ${MES}), 0)::float AS ent, count(*) FILTER (WHERE NOT (${SAL}) AND fecha >= ${MES})::int AS ent_n,
    coalesce(sum(monto) FILTER (WHERE NOT (${SAL}) AND fecha = ${HOY}), 0)::float AS ent_hoy,
    coalesce(sum(monto) FILTER (WHERE ${SAL} AND fecha >= ${MES}), 0)::float AS sal, count(*) FILTER (WHERE ${SAL} AND fecha >= ${MES})::int AS sal_n,
    coalesce(sum(monto) FILTER (WHERE ${SAL} AND fecha BETWEEN ${ANT} AND ${ANT_H}), 0)::float AS sal_ant FROM ${MOVS}`))!;
  const neto = f.ent - f.sal;
  return [disponible(b),
    { clave: 'entradas', etiqueta: 'Entradas del mes', icono: 'arrow-down-left', valor: f.ent, ruta: '/tesoreria',
      datos: [{ texto: n(f.ent_n, 'movimiento', 'movimientos') }, ...(f.ent_hoy ? [{ texto: `Hoy ${dinero(f.ent_hoy)}`, tono: 'ok' as const }] : [])] },
    { clave: 'salidas', etiqueta: 'Salidas del mes', icono: 'arrow-up-right', valor: f.sal, ruta: '/tesoreria?tab=gastos',
      datos: [{ texto: `Neto ${neto < 0 ? '−' : '+'}${dinero(Math.abs(neto))}`, tono: neto < 0 ? 'danger' : 'ok' }, ...delta(pct(f.sal, f.sal_ant), true)] },
    porPagar(b, b.por_cobrar ? [{ texto: `Te deben ${dinero(b.por_cobrar)}`, icono: 'hand-coins', tono: b.pc_venc ? 'warn' : '' }] : [])];
}
