/**
 * rep-4 · Reportes › Producción y caja (docs/plan-reportes.md). Una sola fuente para el dinero: `agenda/dinero.ts`, la
 * misma del recibo de cierre y de la producción de la Agenda. Los montos por médico piden «Ver facturas» (decisión 5 de ag-2).
 */
export type VistaProd = 'medicos' | 'margen' | 'turnos' | 'metodos';
export const VISTAS_PROD: [VistaProd, string, string][] = [['medicos', 'Producción por médico', 'stethoscope'], ['margen', 'Margen por estudio', 'percent'],
  ['turnos', 'Cierres de caja', 'banknote'], ['metodos', 'Cobros por método', 'credit-card']];

export interface FilaMedicoProd {
  id: number | null; nombre: string; n: number; total: number; pct: number; estudios: { nombre: string; n: number; total: number }[];
  /** hon-4c (P10): su honorario del período (el liquidado; lo que falta, estimado con la regla vigente) y lo que le queda a la
   *  clínica (cobrado − insumos − honorario). null para quien no ve los honorarios médicos. */
  honorario?: number | null; estimado?: boolean; clinica?: number | null;
}
export interface FilaMargen {
  item_id: number | null; nombre: string; n: number; cobrado: number;
  /** Costo de insumos según la receta del estudio en Inventario (cantidad × costo promedio de hoy) × veces cobrado. */
  insumos: number; con_receta: boolean;
  /** hon-4c (P10): honorarios médicos del período, de las liquidaciones; lo no liquidado, estimado con la regla vigente
   *  (`honorarios_estimado`). null para quien no ve los honorarios médicos (el margen queda antes de honorarios). */
  honorarios: number | null; honorarios_estimado?: boolean; margen: number; margen_pct: number | null;
}
export interface FilaTurno {
  id: number; numero: string; cajero: string; caja: string; abierta: string; cerrada: string | null; estado: string;
  fondo: number; esperado: number | null; contado: number | null; diferencia: number | null; fuera: boolean; reconteos: number; aprobada_por: string;
}
export interface FilaMetodo { metodo: string; n: number; total: number; pct: number }
export interface ProduccionRep {
  vista: VistaProd; desde: string; hasta: string; etiqueta: string;
  kpis: { k: string; t: string; v: number; fmt: 'money' | 'num' | 'pct'; icono: string; nota?: string; tono?: 'ok' | 'mal' }[];
  medicos: FilaMedicoProd[]; margen: FilaMargen[]; turnos: FilaTurno[]; metodos: FilaMetodo[];
  extranjero: { moneda: string; n: number; total: number; pesos: number }[]; devoluciones: { n: number; total: number };
  permisos: { produccion: boolean; caja: boolean; todos_los_cajeros: boolean }; nota: string;
}
