import { origenAsiento, type AsientoCtb, type ResumenCtb, type SaludCtb } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { exigir, r2, type Quien } from '../tesoreria/comun';
import { FILA_AS } from './asientos';

/**
 * Resumen de la Contabilidad (fin-8a; pulso_get / resumen_get del CRM, ampliado): ingresos, gastos y resultado del mes
 * según los asientos confirmados (contra el mes pasado a la misma fecha), saldos de efectivo, bancos, por cobrar y por
 * pagar, los últimos asientos y la «salud contable»: lo que falta configurar para que los asientos automáticos salgan
 * solos (con el enlace a donde se arregla). Así Agenda, Ventas, Caja, Compras, Gastos y Tesorería quedan alineadas.
 */
const MOV = (tipos: string, signo: string, desde: string, hasta: string) => `coalesce((SELECT sum(${signo}) FROM contabilidad.asientos_detalle d
  JOIN contabilidad.asientos a ON a.id = d.asiento_id JOIN contabilidad.cuentas c ON c.id = d.cuenta_id
  WHERE c.tipo IN (${tipos}) AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND d.deleted_at IS NULL AND a.fecha BETWEEN ${desde} AND ${hasta}), 0)::float`;
const MES = `date_trunc('month', current_date)::date`, ANT = `(date_trunc('month', current_date) - interval '1 month')::date`, ANT_H = `(current_date - interval '1 month')::date`;

export async function resumenCtb(q: Quien): Promise<ResumenCtb> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const m = await uno<ResumenCtb['mes']>(`SELECT ${MOV(`'ingreso'`, 'd.haber - d.debe', MES, 'current_date')} AS ingresos, ${MOV(`'gasto', 'costo'`, 'd.debe - d.haber', MES, 'current_date')} AS gastos,
    0::float AS resultado, (SELECT count(*)::int FROM contabilidad.asientos a WHERE a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha >= ${MES}) AS asientos,
    (SELECT count(*)::int FROM contabilidad.asientos a WHERE a.estado = 'borrador' AND a.deleted_at IS NULL) AS borradores,
    ${MOV(`'ingreso'`, 'd.haber - d.debe', ANT, ANT_H)} AS ant_ingresos, ${MOV(`'gasto', 'costo'`, 'd.debe - d.haber', ANT, ANT_H)} AS ant_gastos`);
  m!.resultado = r2(m!.ingresos - m!.gastos);
  const vivo = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
  const saldos = (await uno<ResumenCtb['saldos']>(`SELECT (SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.caja_chica WHERE ${vivo})::float AS efectivo,
    (SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.bancos WHERE ${vivo})::float AS bancos,
    (SELECT coalesce(sum(total - acreditado - pagado), 0) FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial', 'vencida'))::float AS por_cobrar,
    ((SELECT coalesce(sum(total), 0) FROM contabilidad.gastos WHERE ${vivo} AND estado = 'pendiente') + (SELECT coalesce(sum(a_pagar - pagado), 0) FROM compras.facturas
      WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial')))::float AS por_pagar`))!;
  const ultimos = await sel<AsientoCtb>(`SELECT ${FILA_AS}, '' AS origen FROM contabilidad.asientos a WHERE a.deleted_at IS NULL ORDER BY a.fecha DESC, a.id DESC LIMIT 8`);
  for (const x of ultimos) x.origen = origenAsiento(x.referencia)?.[1] ?? 'Manual';
  const cuentas = await num(`SELECT count(*) FROM contabilidad.cuentas WHERE deleted_at IS NULL`);
  return { mes: m!, saldos, ultimos, salud: await salud(cuentas, m!.borradores), cuentas };
}

async function salud(cuentas: number, borradores: number): Promise<SaludCtb[]> {
  const cfg = async (k: string) => (await cfgNum(k, 0, 0, 1e12)) > 0, CFG = '/configuracion/finanzas?s=contabilidad';
  const c = await uno<{ tes: number; items: number; conceptos: number }>(`SELECT
      (SELECT count(*)::int FROM contabilidad.caja_chica WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND cuenta_contable_id IS NULL)
      + (SELECT count(*)::int FROM contabilidad.bancos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND cuenta_contable_id IS NULL) AS tes,
      (SELECT count(*)::int FROM finanzas.items WHERE deleted_at IS NULL AND coalesce(activo, true) AND cuenta_venta_id IS NULL) AS items,
      (SELECT count(*)::int FROM contabilidad.conceptos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(tipo, 'ambos') <> 'ingreso' AND cuenta_id IS NULL) AS conceptos`);
  const l: SaludCtb[] = [
    { clave: 'plan', ok: cuentas > 0, texto: cuentas ? `Plan de cuentas con ${cuentas} cuentas` : 'Carga el plan de cuentas (hay un catálogo base para clínicas)', ruta: '/contabilidad?tab=cuentas' },
    { clave: 'gastos', ok: (await cfg('diario_gastos_id')) && (await cfg('cuenta_gastos_defecto_id')), texto: 'Diario y cuenta general de los gastos pagados', ruta: CFG },
    { clave: 'citas', ok: (await cfg('diario_ingresos_caja_id')) && (await cfg('diario_ingresos_banco_id')), texto: 'Diarios de los cobros de citas (caja y banco)', ruta: CFG },
    { clave: 'mov', ok: await cfg('diario_movimientos_id'), texto: 'Diario de los movimientos de caja y banco', ruta: CFG },
    { clave: 'ventas', ok: (await cfg('vta_cuenta_cxc_id')) && (await cfg('vta_cuenta_ingresos_id')) && (await cfg('vta_cuenta_cobro_efectivo_id')), texto: 'Cuentas de las facturas de venta y sus cobros', ruta: CFG },
    { clave: 'compras', ok: await cfg('cmp_cuenta_cxp_id'), texto: 'Cuenta de Proveedores por pagar (Compras)', ruta: '/configuracion/finanzas?s=compras' },
    { clave: 'tes', ok: !c?.tes, texto: c?.tes ? `${c.tes} caja(s) o banco(s) sin cuenta contable` : 'Cajas y bancos con su cuenta contable', ruta: '/tesoreria' },
    { clave: 'items', ok: !c?.items, texto: c?.items ? `${c.items} ítem(s) sin «Cuenta de venta» (sus cobros no se contabilizan)` : 'Ítems con su cuenta de venta', ruta: '/item' },
    { clave: 'conceptos', ok: !c?.conceptos, texto: c?.conceptos ? `${c.conceptos} concepto(s) de gasto sin cuenta (se usa la general)` : 'Conceptos de gasto con su cuenta', ruta: '/contabilidad?tab=catalogos&cat=conceptos' },
    { clave: 'borradores', ok: !borradores, texto: borradores ? `${borradores} asiento(s) en borrador por confirmar` : 'Sin borradores pendientes', ruta: '/contabilidad?tab=asientos&estado=borrador' },
  ];
  return l;
}
