/**
 * Períodos contables (fin-8b1; includes/contab-periodos.php del CRM): años fiscales con sus meses o trimestres, revisión
 * antes de cerrar, cierre y reapertura con motivo (historial), generación automática y el cierre anual (asiento que deja
 * en cero ingresos, costos y gastos contra «Resultado del ejercicio»).
 */
export type EstadoPeriodoCtb = 'abierto' | 'cerrado';
export type TipoPeriodoCtb = 'mensual' | 'trimestral' | 'anual' | 'manual';

export interface PeriodoCtb {
  id: number; periodo_fiscal_id: number | null; nombre: string; tipo: TipoPeriodoCtb; numero: number | null; fecha_inicio: string; fecha_fin: string;
  estado: EstadoPeriodoCtb; cerrado_en: string | null; cerrado_por: string; motivo_cierre: string;
  asientos: number; borradores: number; monto: number; es_hoy: boolean;
}
export interface FiscalCtb {
  id: number; nombre: string; ejercicio: number; fecha_inicio: string; fecha_fin: string; estado: EstadoPeriodoCtb; cerrado_en: string | null; cerrado_por: string;
  motivo_cierre: string; cierre: { id: number; numero: string; estado: string } | null; contables: PeriodoCtb[]; n: number; n_cerrados: number; avance: number; es_hoy: boolean;
}
export interface PaginaPeriodos { fiscales: FiscalCtb[]; sueltos: PeriodoCtb[]; hoy: { nombre: string; estado: string }; fecha_hoy: string; exigir: boolean }

export interface PropuestaPeriodo { nombre: string; numero: number; fecha_inicio: string; fecha_fin: string; tipo: TipoPeriodoCtb; existe: boolean; choca: string | null }

export type EstadoCheck = 'ok' | 'warn' | 'info';
export interface CheckCierre { estado: EstadoCheck; clave: string; titulo: string; detalle: string; n: number; monto: number; ruta: string | null }
export interface RevisionCierre { periodo: { id: number; nombre: string; fecha_inicio: string; fecha_fin: string; estado: EstadoPeriodoCtb }; checks: CheckCierre[]; advertencias: number }

export interface LineaCierreAnual { cuenta_id: number; codigo: string; nombre: string; tipo: string; debe: number; haber: number }
export interface CierreAnual {
  fiscal: { id: number; nombre: string; fecha_fin: string; estado: EstadoPeriodoCtb; cierre_asiento_id: number | null };
  lineas: LineaCierreAnual[]; ingresos: number; costos_gastos: number; resultado: number; total_debe: number; total_haber: number;
  cuenta_resultado: { id: number; nombre: string }; diario: { id: number; nombre: string };
}
export interface HistPeriodo { accion: string; motivo: string; detalle: string; usuario: string; fecha: string }

export const ACCION_PERIODO: Record<string, [string, string]> = {
  crear: ['Creado', 'plus'], editar: ['Editado', 'pencil'], eliminar: ['Eliminado', 'trash-2'], generar: ['Meses generados', 'sparkles'],
  cerrar: ['Cerrado', 'lock'], reabrir: ['Reabierto', 'lock-open'], cierre_anual: ['Asiento de cierre', 'book-check'],
  cierre_revertido: ['Cierre revertido', 'undo-2'], apertura_siguiente: ['Año siguiente abierto', 'calendar-plus'],
};
export const MESES_CTB = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
