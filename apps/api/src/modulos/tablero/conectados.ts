import type { KpiModulo, ModuloDash, ModuloDashId, RangoInfo } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import { resumenCtb } from '../contabilidad/resumen';
import { resumenInv } from '../inventario/leer';
import { antiguedad } from '../seguros/cartera';
import { resumen as resumenTareas } from '../tareas/leer';
import { delta } from '../reportes/rango';

/**
 * Módulos propios de Ecognia en «Tus módulos» (Carlos, 28-nov: «el dashboard debe estar conectado a los módulos de
 * Ecognia»): ARS, Ventas, Compras, Inventario, Contabilidad, Historia clínica y Tareas. Siempre que el módulo ya tiene
 * su resumen, se usa ese mismo (antiguedad de ARS, resumenInv, resumenCtb, resumen de Tareas): así el panel y el módulo
 * dicen siempre lo mismo. Lo que no existía se calcula con una consulta agregada.
 * Tareas y Contabilidad dependen del usuario (sus tareas, su permiso): no van al caché compartido.
 */
export const POR_USUARIO: ModuloDashId[] = ['tareas', 'contabilidad'];
type Def = { titulo: string; icono: string; url: string; tono: string; kpis: (R: RangoInfo, q: Quien) => Promise<KpiModulo[]> };
const k = (id: string, label: string, v: number | null, icono: string, tono: string, fmt: KpiModulo['fmt'] = 'num', prev?: number | null, url?: string): KpiModulo =>
  ({ id, label, v, icono, tono, fmt, delta: prev === undefined ? null : delta(v, prev ?? null), url });
const N = (x: unknown) => (x == null ? 0 : Number(x));
const P = (R: RangoInfo) => ({ d: R.desde, h: R.hasta_calc, pd: R.prev_desde, ph: R.prev_hasta, hoy: R.hoy });
const DIA = (c: string) => `(${c} AT TIME ZONE 'America/Santo_Domingo')::date`;

export const CONECTADOS: Partial<Record<ModuloDashId, Def>> = {
  ars: { titulo: 'ARS · seguros', icono: 'shield-check', url: '/ars', tono: 'teal', kpis: async (R, q) => {
    const t = await antiguedad(q), s = (c: 'por_reclamar' | 'reclamado' | 't90' | 'total') => t.reduce((a, x) => a + N(x[c]), 0);
    const g = await uno<Record<string, unknown>>(`SELECT coalesce(sum(glosa) FILTER (WHERE ${DIA('creado_en')} BETWEEN :d::date AND :h::date), 0) AS glosa,
        coalesce(sum(monto) FILTER (WHERE ${DIA('creado_en')} BETWEEN :d::date AND :h::date), 0) AS monto,
        count(*) FILTER (WHERE estado = 'por_reclamar') AS pend FROM finanzas.ars_reclamos WHERE estado <> 'anulado'`, P(R));
    const pct = N(g?.monto) > 0 ? Math.round((N(g?.glosa) / N(g?.monto)) * 1000) / 10 : 0;
    return [k('total', 'Por cobrar a las ARS', s('total'), 'wallet', 'teal', 'money'), k('por_reclamar', 'Sin reclamar', s('por_reclamar'), 'file-clock', 'amber', 'money'),
      k('reclamado', 'Reclamado (en lotes)', s('reclamado'), 'send', 'blue', 'money'), k('t90', 'Con más de 90 días', s('t90'), 'timer', 'red', 'money'),
      k('glosa', 'Glosa del período', pct, 'percent', 'rose', 'pct'), k('pendientes', 'Servicios por reclamar', N(g?.pend), 'list-checks', 'purple')];
  } },
  ventas: { titulo: 'Ventas y facturación', icono: 'receipt', url: '/ventas', tono: 'green', kpis: async (R) => {
    const f = await uno<Record<string, unknown>>(`SELECT
        coalesce(sum(total) FILTER (WHERE estado NOT IN ('borrador', 'anulada') AND ${DIA('emitida_en')} BETWEEN :d::date AND :h::date), 0) AS fac,
        coalesce(sum(total) FILTER (WHERE estado NOT IN ('borrador', 'anulada') AND ${DIA('emitida_en')} BETWEEN :pd::date AND :ph::date), 0) AS fac_p,
        count(*) FILTER (WHERE estado NOT IN ('borrador', 'anulada') AND ${DIA('emitida_en')} BETWEEN :d::date AND :h::date) AS n,
        coalesce(sum(total - acreditado - pagado) FILTER (WHERE estado IN ('emitida', 'parcial', 'vencida')), 0) AS por_cobrar,
        count(*) FILTER (WHERE estado = 'vencida' OR (estado IN ('emitida', 'parcial') AND vence < :hoy::date)) AS vencidas,
        count(*) FILTER (WHERE estado = 'borrador') AS bor
      FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura'`, P(R));
    return [k('facturado', 'Facturado en el período', N(f?.fac), 'receipt', 'green', 'money', N(f?.fac_p)), k('facturas', 'Facturas emitidas', N(f?.n), 'file-text', 'blue'),
      k('por_cobrar', 'Por cobrar', N(f?.por_cobrar), 'hand-coins', 'amber', 'money'), k('vencidas', 'Facturas vencidas', N(f?.vencidas), 'timer', 'red'),
      k('borradores', 'Borradores', N(f?.bor), 'pencil', 'purple')];
  } },
  compras: { titulo: 'Compras', icono: 'shopping-cart', url: '/compras', tono: 'orange', kpis: async (R) => {
    const f = await uno<Record<string, unknown>>(`SELECT
        (SELECT count(*) FROM compras.ordenes WHERE deleted_at IS NULL AND estado IN ('borrador', 'enviada', 'parcial')) AS abiertas,
        (SELECT coalesce(sum(a_pagar - pagado), 0) FROM compras.facturas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial')) AS por_pagar,
        (SELECT count(*) FROM compras.facturas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial') AND vence < :hoy::date) AS vencidas,
        (SELECT coalesce(sum(total), 0) FROM compras.facturas WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha BETWEEN :d::date AND :h::date) AS per,
        (SELECT coalesce(sum(total), 0) FROM compras.facturas WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha BETWEEN :pd::date AND :ph::date) AS per_p`, P(R));
    return [k('comprado', 'Comprado en el período', N(f?.per), 'shopping-cart', 'orange', 'money', N(f?.per_p)), k('por_pagar', 'Por pagar a proveedores', N(f?.por_pagar), 'wallet', 'amber', 'money'),
      k('vencidas', 'Facturas de compra vencidas', N(f?.vencidas), 'timer', 'red'), k('ordenes', 'Órdenes abiertas', N(f?.abiertas), 'clipboard-list', 'blue')];
  } },
  inventario: { titulo: 'Inventario médico', icono: 'warehouse', url: '/inventario', tono: 'cyan', kpis: async () => {
    const r = (await resumenInv()).kpi;
    return [k('reponer', 'Por reponer', r.reponer, 'package', 'red'), k('agotados', 'Agotados', r.agotados, 'ban', 'red'),
      k('criticos', 'Bajo el mínimo', r.criticos, 'triangle-alert', 'amber'), k('por_vencer', 'Por vencer', r.por_vencer, 'clock', 'amber'),
      k('vencidos', 'Vencidos con existencia', r.vencidos, 'timer', 'red'), k('valor', 'Valor del inventario', r.valor, 'coins', 'green', 'money')];
  } },
  contabilidad: { titulo: 'Contabilidad', icono: 'calculator', url: '/contabilidad', tono: 'blue', kpis: async (_R, q) => {
    const c = await resumenCtb(q);
    return [k('resultado', 'Resultado del mes', c.mes.resultado, 'scale', 'blue', 'money', c.mes.ant_ingresos - c.mes.ant_gastos),
      k('ingresos', 'Ingresos del mes', c.mes.ingresos, 'trending-up', 'green', 'money', c.mes.ant_ingresos),
      k('gastos', 'Gastos del mes', c.mes.gastos, 'trending-down', 'rose', 'money', c.mes.ant_gastos),
      k('por_cobrar', 'Por cobrar', c.saldos.por_cobrar, 'hand-coins', 'amber', 'money'), k('por_pagar', 'Por pagar', c.saldos.por_pagar, 'wallet', 'orange', 'money'),
      k('borradores', 'Asientos en borrador', c.mes.borradores, 'notebook', 'purple')];
  } },
  historia: { titulo: 'Historia clínica', icono: 'heart-pulse', url: '/historia-clinica', tono: 'rose', kpis: async (R) => {
    const f = await uno<Record<string, unknown>>(`SELECT count(*) FILTER (WHERE ${DIA('coalesce(fecha_consulta, creado_en)')} = :hoy::date) AS hoy,
        count(*) FILTER (WHERE ${DIA('coalesce(fecha_consulta, creado_en)')} BETWEEN :d::date AND :h::date) AS per,
        count(*) FILTER (WHERE ${DIA('coalesce(fecha_consulta, creado_en)')} BETWEEN :pd::date AND :ph::date) AS per_p,
        count(*) FILTER (WHERE coalesce(estado, '') <> 'cerrada' AND ${DIA('coalesce(fecha_consulta, creado_en)')} < :hoy::date) AS abiertas,
        (SELECT count(*) FROM clinico.historias_clinicas WHERE deleted_at IS NULL) AS hcs
      FROM clinico.hc_consultas WHERE deleted_at IS NULL`, P(R));
    return [k('hoy', 'Consultas hoy', N(f?.hoy), 'calendar-check', 'cyan'), k('periodo', 'Consultas del período', N(f?.per), 'stethoscope', 'rose', 'num', N(f?.per_p)),
      k('abiertas', 'Consultas sin cerrar (días anteriores)', N(f?.abiertas), 'lock-open', 'amber'), k('historias', 'Expedientes', N(f?.hcs), 'folder-heart', 'purple')];
  } },
  tareas: { titulo: 'Tareas', icono: 'list-checks', url: '/tareas', tono: 'purple', kpis: async (_R, q) => {
    const t = await resumenTareas(q);
    return [k('hoy', 'Pendientes hoy', t.hoy, 'list-checks', 'purple'), k('vencidas', 'Vencidas', t.vencidas, 'timer', 'red'),
      k('semana', 'Esta semana', t.semana, 'calendar-days', 'blue'), k('hechas_hoy', 'Hechas hoy', t.hechas_hoy, 'circle-check', 'green')];
  } },
};

export async function conectadosDash(R: RangoInfo, q: Quien, ids: ModuloDashId[], fallas: string[]): Promise<ModuloDash[]> {
  return Promise.all(ids.map(async (id) => {
    const d = CONECTADOS[id]!;
    let kpis: KpiModulo[] = [];
    try { kpis = await d.kpis(R, q); } catch (e) { console.error(`[dashboard] módulo ${id}`, resumenError(e)); fallas.push(`${d.titulo}: no se pudo calcular`); }
    return { id, titulo: d.titulo, icono: d.icono, url: d.url, tono: d.tono, kpis, serie: null, dist: null };
  }));
}
