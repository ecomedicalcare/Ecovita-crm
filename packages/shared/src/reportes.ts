/**
 * rep-1 · Reportes (reportes-data.php · includes/reportes-datos.php del CRM, R16), reestructurado.
 * Pestañas: Resumen · Citas · Pacientes · Médicos · Finanzas; cada bloque solo con su permiso.
 */
export type RangoRep = 'hoy' | '7d' | '30d' | 'mes' | 'mes_ant' | 'trim' | 'anio' | 'custom';
export const RANGOS_REP: [RangoRep, string][] = [['hoy', 'Hoy'], ['7d', '7 días'], ['30d', '30 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes anterior'],
  ['trim', 'Trimestre'], ['anio', 'Año'], ['custom', 'Personalizado']];
export type TabRep = 'resumen' | 'citas' | 'pacientes' | 'medicos' | 'finanzas' | 'comercial' | 'inventario' | 'produccion' | 'contables' | 'rrhh';
export const TABS_REP: [TabRep, string, string][] = [['resumen', 'Resumen', 'layout-grid'], ['citas', 'Citas', 'calendar-check'], ['pacientes', 'Pacientes', 'users'],
  ['medicos', 'Médicos', 'stethoscope'], ['finanzas', 'Finanzas', 'wallet'], ['comercial', 'Comerciales', 'briefcase'], ['inventario', 'Inventario', 'warehouse'], ['produccion', 'Producción y caja', 'hand-coins'], ['contables', 'Contables y fiscales', 'calculator'],
  ['rrhh', 'RR. HH. y nómina', 'id-card']]; // nom-9 (D1)

export interface RangoInfo {
  id: RangoRep; desde: string; hasta: string; /** Los totales llegan solo hasta hoy. */ hasta_calc: string; prev_desde: string; prev_hasta: string;
  agrupar: 'dia' | 'semana' | 'mes'; dias: number; etiqueta: string; hoy: string;
}
export interface KpiRep { v: number; prev: number | null; delta: number | null; serie: number[] | null; fmt: 'num' | 'pct' | 'money'; /** Menos es mejor. */ inv: boolean }
export type KpiClave = 'citas' | 'completadas' | 'asistencia' | 'cancelacion' | 'atendidos' | 'nuevos' | 'ingresos' | 'ticket' | 'gastos' | 'utilidad';
export interface PermisosRep { citas: boolean; pacientes: boolean; medicos: boolean; finanzas: boolean; pdf: boolean; excel: boolean }
export interface Hallazgo { icono: string; tono: 'blue' | 'purple' | 'red' | 'green' | 'teal' | 'amber' | 'rose'; txt: string }
export interface Estados { pendiente: number; confirmada: number; completada: number; cancelada: number; no_show: number; otros: number; total: number }
export interface Conteo { k: string; n: number }
export interface Monto { k: string; t: number; n: number }

export interface CitasRep {
  estados: Estados; estados_prev: Estados;
  serie: { pendiente: number[]; confirmada: number[]; completada: number[]; cancelada: number[]; total: number[] };
  embudo: Conteo[]; heat: { m: number[][]; hmin: number; hmax: number }; dia_semana: number[];
  estudios: { k: string; n: number; completadas: number; canceladas: number }[]; origen: Conteo[];
  anticipacion: { promedio: number; buckets: Record<string, number> } | null; proximas_7d: number;
}
export interface PacientesRep {
  activos: number; nuevos_serie: number[]; edad: Record<string, number>; sexo: Record<string, number>;
  recurrencia: { nuevos: number; recurrentes: number } | null;
}
export interface MedicoRep { nombre: string; citas: number; completadas: number; canceladas: number; pacientes: number; asistencia: number; /** Producción cobrada (con «Finanzas»). */ ingresos: number | null }
export interface FinanzasRep {
  serie: { ingresos: number[]; gastos: number[]; neto: number[] }; margen: number | null;
  por_concepto: Monto[]; metodos: Monto[]; servicios: Monto[]; descuentos: number; sin_cobro: { n: number; t: number };
}
export interface DatosRep {
  generado: string; rango: RangoInfo; keys: string[]; permisos: PermisosRep; kpis: Partial<Record<KpiClave, KpiRep>>; insights: Hallazgo[];
  citas: CitasRep | null; pacientes: PacientesRep | null; medicos: { lista: MedicoRep[]; sin_medico: number } | null; finanzas: FinanzasRep | null;
}
/** Exportar a Excel: los mismos datos más el membrete del centro. */
export interface ExcelRep { datos: DatosRep; centro: { nombre: string; logo: string | null }; usuario: string }
