/**
 * Reportes contables (fin-8b2; reporte_* de contabilidad-actions.php): balanza de comprobación, estado de resultados
 * comparado y mes a mes, balance general (comparable a otra fecha), flujo de efectivo real de cajas y bancos, ITBIS
 * (facturado, adelantado y a pagar) y resultado por centro de costo. Todos excluyen el asiento de cierre anual donde
 * corresponde, se imprimen y se bajan en CSV (bitácora).
 */
export type ReporteCtb = 'balanza' | 'resultados' | 'balance' | 'flujo' | 'itbis' | 'centros';
export const REPORTES_CTB: [ReporteCtb, string, string, string][] = [
  ['resultados', 'Resultados', 'trending-up', 'Ingresos, costos y gastos: utilidad del período, comparada'],
  ['balance', 'Balance general', 'scale', 'Lo que la clínica tiene y debe a una fecha'],
  ['balanza', 'Balanza', 'list-checks', 'Debe, haber y saldo de cada cuenta en el rango'],
  ['flujo', 'Flujo de efectivo', 'arrow-left-right', 'Lo que entró y salió de cajas y bancos'],
  ['itbis', 'ITBIS', 'percent', 'Facturado, adelantado en compras y lo que toca pagar'],
  ['centros', 'Centros de costo', 'target', 'Resultado por área (imágenes, laboratorio, consulta…)'],
];

export interface FilaBalanza { id: number; codigo: string; nombre: string; tipo: string; naturaleza: string; debe: number; haber: number; saldo: number }
export interface Balanza { cuentas: FilaBalanza[]; total_debe: number; total_haber: number; cuadra: boolean }

export interface CuentaMonto { id: number; codigo: string; nombre: string; monto: number; anterior: number }
export interface Resultados {
  desde: string; hasta: string; ingresos: number; costos: number; gastos: number; utilidad_bruta: number; utilidad_neta: number; margen: number | null;
  detalle: { ingreso: CuentaMonto[]; costo: CuentaMonto[]; gasto: CuentaMonto[] };
  anterior: { desde: string; hasta: string; criterio: 'mes_anterior' | 'anio_anterior'; ingresos: number; costos: number; gastos: number; utilidad_neta: number };
  serie: { mes: string; ingresos: number; egresos: number; utilidad: number }[];
}

export interface Balance {
  hasta: string; comparar: string | null; grupos: { activo: CuentaMonto[]; pasivo: CuentaMonto[]; patrimonio: CuentaMonto[] };
  activo: number; pasivo: number; patrimonio: number; resultado: number; pasivo_patrimonio: number; diferencia: number;
  antes: { activo: number; pasivo: number; patrimonio: number; resultado: number } | null;
}

export interface Flujo {
  saldo_inicial: number; entradas: number; salidas: number; saldo_final: number; saldo_hoy: number;
  meses: { mes: string; entradas: number; salidas: number; neto: number; saldo: number }[];
  categorias: { clave: string; nombre: string; entradas: number; salidas: number; neto: number }[];
}

export interface MesItbis { mes: string; facturado: number; ventas: number; adelantado: number; compras: number; sin_ncf: number; retenido: number; a_pagar: number }
export interface Itbis { meses: MesItbis[]; total: Omit<MesItbis, 'mes'>; en_cuenta: number | null; cuenta: string }

export interface FilaCentro { id: number; codigo: string; nombre: string; ingresos: number; costos: number; gastos: number; resultado: number; margen: number | null }
export interface Centros { centros: FilaCentro[] }
