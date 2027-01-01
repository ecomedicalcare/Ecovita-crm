import { REPORTES_CTB, sinFormula, type ReporteCtb } from '@ecovita/shared';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, type Quien } from '../tesoreria/comun';
import { balance, balanza, resultados } from './reportes';
import { centros, flujo, itbis } from './reportes2';

/** CSV de cada reporte contable (fin-8b2), separado por «;» con BOM para Excel; cada descarga queda en la bitácora. */
const c = (v: unknown) => `"${sinFormula(v).replace(/"/g, '""')}"`, n = (v: number) => v.toFixed(2);

async function filas(q: Quien, r: ReporteCtb, sp: URLSearchParams): Promise<[string, string[]]> {
  if (r === 'balanza') { const b = await balanza(q, sp); return [`${b.desde}_${b.hasta}`, ['Código;Cuenta;Tipo;Debe;Haber;Saldo',
    ...b.cuentas.map((x) => [c(x.codigo), c(x.nombre), c(x.tipo), n(x.debe), n(x.haber), n(x.saldo)].join(';')), ['', c('Totales'), '', n(b.total_debe), n(b.total_haber), ''].join(';')]]; }
  if (r === 'resultados') { const x = await resultados(q, sp), out = ['Sección;Código;Cuenta;Monto;Período anterior'];
    for (const [t, l] of [['Ingresos', x.detalle.ingreso], ['Costos', x.detalle.costo], ['Gastos', x.detalle.gasto]] as const)
      for (const k of l) out.push([c(t), c(k.codigo), c(k.nombre), n(k.monto), n(k.anterior)].join(';'));
    out.push([c('Utilidad bruta'), '', '', n(x.utilidad_bruta), ''].join(';'), [c('Utilidad neta'), '', '', n(x.utilidad_neta), n(x.anterior.utilidad_neta)].join(';'));
    return [`${x.desde}_${x.hasta}`, out]; }
  if (r === 'balance') { const b = await balance(q, sp), out = [`Grupo;Código;Cuenta;Al ${b.hasta}${b.comparar ? `;Al ${b.comparar}` : ''}`];
    for (const [t, l] of [['Activo', b.grupos.activo], ['Pasivo', b.grupos.pasivo], ['Patrimonio', b.grupos.patrimonio]] as const)
      for (const k of l) out.push([c(t), c(k.codigo), c(k.nombre), n(k.monto), ...(b.comparar ? [n(k.anterior)] : [])].join(';'));
    out.push([c('Resultado del período'), '', '', n(b.resultado)].join(';'), [c('Total activo'), '', '', n(b.activo)].join(';'), [c('Pasivo + patrimonio + resultado'), '', '', n(b.pasivo_patrimonio)].join(';'));
    return [b.hasta, out]; }
  if (r === 'flujo') { const f = await flujo(q, sp); return [`${f.desde}_${f.hasta}`, ['Mes;Entradas;Salidas;Neto;Saldo', [c('Saldo inicial'), '', '', '', n(f.saldo_inicial)].join(';'),
    ...f.meses.map((m) => [c(m.mes), n(m.entradas), n(m.salidas), n(m.neto), n(m.saldo)].join(';')), '', 'Origen;Entradas;Salidas;Neto',
    ...f.categorias.map((k) => [c(k.nombre), n(k.entradas), n(k.salidas), n(k.neto)].join(';'))]]; }
  if (r === 'itbis') { const i = await itbis(q, sp); return [`${i.desde}_${i.hasta}`, ['Mes;Ventas gravadas;ITBIS facturado;Compras con NCF;ITBIS adelantado;ITBIS sin NCF válido;ITBIS retenido;Estimado a pagar',
    ...i.meses.map((m) => [c(m.mes), n(m.ventas), n(m.facturado), n(m.compras), n(m.adelantado), n(m.sin_ncf), n(m.retenido), n(m.a_pagar)].join(';')),
    [c('Total'), n(i.total.ventas), n(i.total.facturado), n(i.total.compras), n(i.total.adelantado), n(i.total.sin_ncf), n(i.total.retenido), n(i.total.a_pagar)].join(';')]]; }
  if (r === 'centros') { const x = await centros(q, sp); return [`${x.desde}_${x.hasta}`, ['Centro;Ingresos;Costos;Gastos;Resultado;Margen %',
    ...x.centros.map((k) => [c(k.nombre), n(k.ingresos), n(k.costos), n(k.gastos), n(k.resultado), k.margen ?? ''].join(';'))]]; }
  throw err('Reporte no reconocido.', 404);
}

export async function reporteCsv(q: Quien, sp: URLSearchParams, p: Peticion): Promise<Response> {
  const r = sp.get('r') as ReporteCtb, info = REPORTES_CTB.find(([k]) => k === r);
  if (!info) throw err('Reporte no reconocido.', 404);
  const [sufijo, lineas] = await filas(q, r, sp);
  await registrarLog(q.uid, 'exportar_reporte_contable', 'contabilidad', `Exportó «${info[1]}» (${sufijo.replace('_', ' a ')}) en CSV`, p);
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="${r}-${sufijo}.csv"` } });
}
