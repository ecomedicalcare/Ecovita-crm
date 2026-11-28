/**
 * rep-5 · Reportes › Contables y fiscales: resumen comparado con el período anterior hecho con los MISMOS reportes de
 * Contabilidad (resultados, ITBIS, flujo, balance); el detalle se abre en Contabilidad, sin copiarlo.
 */
export interface KpiContable { k: string; t: string; v: number; prev: number | null; delta: number | null; icono: string; inv: boolean; fmt: 'money' | 'pct' }
export interface ContablesRep {
  etiqueta: string; desde: string; hasta: string; hasta_calc: string; prev_desde: string; prev_hasta: string;
  kpis: KpiContable[];
  serie: { mes: string; ingresos: number; egresos: number; utilidad: number }[];
  balance: { activo: number; pasivo: number; patrimonio: number; resultado: number; diferencia: number; antes: { activo: number; pasivo: number; patrimonio: number } | null };
  flujo: { saldo_inicial: number; entradas: number; salidas: number; saldo_final: number };
  itbis: { facturado: number; adelantado: number; retenido: number; a_pagar: number; en_cuenta: number | null };
}
