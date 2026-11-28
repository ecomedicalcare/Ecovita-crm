import { redondear2 as r2, type ContablesRep } from '@ecovita/shared';
import { exigir, puede, type Quien } from '../agenda/comun';
import { balance, resultados } from '../contabilidad/reportes';
import { flujo, itbis } from '../contabilidad/reportes2';
import { rangoRep } from './rango';

/**
 * rep-5 · Reportes › Contables y fiscales. No calcula nada propio: llama a los MISMOS reportes de Contabilidad
 * (resultados, ITBIS, flujo y balance) con el período de Reportes y el período anterior, y arma el resumen comparado.
 * El detalle se abre en Contabilidad con el mismo período (enlaces en la pantalla). Pide «Ver contabilidad».
 */
const delta = (v: number, p: number) => (p ? Math.round(((v - p) / Math.abs(p)) * 1000) / 10 : null);

export async function contablesRep(q: Quien, g: URLSearchParams): Promise<ContablesRep> {
  exigir(puede(q, 'puede_ver_contabilidad'), 'Necesitas «Ver contabilidad» para los reportes contables.');
  const R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta'));
  const sp = (d: string, h: string, extra: Record<string, string> = {}) => new URLSearchParams({ desde: d, hasta: h, ...extra });
  const [act, ant, iv, ivAnt, fl, bal] = await Promise.all([
    resultados(q, sp(R.desde, R.hasta_calc)), resultados(q, sp(R.prev_desde, R.prev_hasta)), itbis(q, sp(R.desde, R.hasta_calc)), itbis(q, sp(R.prev_desde, R.prev_hasta)),
    flujo(q, sp(R.desde, R.hasta_calc)), balance(q, sp('', R.hasta_calc, { comparar: R.prev_hasta })),
  ]);
  const k = (key: string, t: string, v: number, p: number | null, icono: string, inv = false, fmt: 'money' | 'pct' = 'money') =>
    ({ k: key, t, v: r2(v), prev: p === null ? null : r2(p), delta: p === null ? null : delta(v, p), icono, inv, fmt });
  const egresos = act.costos + act.gastos, egresosAnt = ant.costos + ant.gastos;
  return {
    etiqueta: R.etiqueta, desde: R.desde, hasta: R.hasta, hasta_calc: R.hasta_calc, prev_desde: R.prev_desde, prev_hasta: R.prev_hasta,
    kpis: [
      k('ingresos', 'Ingresos', act.ingresos, ant.ingresos, 'trending-up'),
      k('egresos', 'Costos y gastos', egresos, egresosAnt, 'trending-down', true),
      k('utilidad', 'Utilidad neta', act.utilidad_neta, ant.utilidad_neta, 'piggy-bank'),
      k('margen', 'Margen', act.margen ?? 0, ant.margen, 'percent', false, 'pct'),
      k('itbis', 'ITBIS a pagar', iv.total.a_pagar, ivAnt.total.a_pagar, 'landmark', true),
      k('flujo', 'Flujo neto de efectivo', fl.entradas - fl.salidas, null, 'arrow-left-right'),
    ],
    serie: act.serie,
    balance: { activo: bal.activo, pasivo: bal.pasivo, patrimonio: bal.patrimonio, resultado: bal.resultado, diferencia: bal.diferencia,
      antes: bal.antes ? { activo: bal.antes.activo, pasivo: bal.antes.pasivo, patrimonio: bal.antes.patrimonio } : null },
    flujo: { saldo_inicial: fl.saldo_inicial, entradas: fl.entradas, salidas: fl.salidas, saldo_final: fl.saldo_final },
    itbis: { facturado: iv.total.facturado, adelantado: iv.total.adelantado, retenido: iv.total.retenido, a_pagar: iv.total.a_pagar, en_cuenta: iv.en_cuenta },
  };
}
