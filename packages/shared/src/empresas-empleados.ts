import { z } from 'zod';

/**
 * Empleados de una empresa (empresas-3, plan-empresas §5 y §6): estado de atención, aptitud y vigencia de cada uno,
 * indicadores de atención y salud, e importación de la nómina por Excel o CSV con emparejamiento por documento.
 */

/** Estado de atención del empleado según su última evaluación con esa empresa. */
export const ESTADOS_EMPLEADO = [
  ['sin_evaluar', 'Sin evaluar', 'neutro'], ['citado', 'Citado', 'info'], ['en_proceso', 'En proceso', 'aviso'],
  ['vigente', 'Vigente', 'ok'], ['por_vencer', 'Por vencer', 'aviso'], ['vencido', 'Vencido', 'peligro'],
] as const;
export type EstadoEmpleado = (typeof ESTADOS_EMPLEADO)[number][0];

export interface EmpleadoFila {
  id: number; paciente_id: number; nombre: string; codigo: string; documento: string; sexo: string; edad: number | null;
  cargo: string; area: string; puesto_riesgo: boolean; fecha_ingreso: string; tipo_examen: string; activo: boolean;
  estado: EstadoEmpleado; aptitud: string | null; restricciones: string; ultima: string | null; vence: string | null; eval_id: number | null;
}

/** Indicadores de atención y salud de la empresa (plan §4). */
export interface KpiEmpleados {
  registrados: number; atendidos_12m: number; sin_atender: number; cobertura: number | null;
  aptos: number; restricciones: number; no_aptos: number; pendientes: number;
  vencidos: number; por_vencer_30: number; por_vencer_60: number;
  por_estado: Record<EstadoEmpleado, number>;
}

export interface FiltrosEmpleados { q: string; estado: '' | EstadoEmpleado; area: string; cargo: string; riesgo: '' | '1'; bajas: '' | '1'; p: number }
export interface ListaEmpleados {
  filas: EmpleadoFila[]; total: number; porPagina: number; kpi: KpiEmpleados;
  areas: string[]; cargos: string[]; tipos: { clave: string; nombre: string }[];
}

/** Una fila de la nómina tal como viene del Excel (todo texto; el servidor valida). */
export const filaNominaSchema = z.object({
  fila: z.number().int(),
  documento: z.string().max(30).default(''),
  nombres: z.string().max(120).default(''),
  apellidos: z.string().max(120).default(''),
  sexo: z.string().max(12).default(''),
  nacimiento: z.string().max(20).default(''),
  telefono: z.string().max(40).default(''),
  correo: z.string().max(200).default(''),
  cargo: z.string().max(100).default(''),
  area: z.string().max(100).default(''),
  riesgo: z.string().max(10).default(''),
  ingreso: z.string().max(20).default(''),
  examen: z.string().max(60).default(''),
});
export type FilaNomina = z.infer<typeof filaNominaSchema>;
export const importarNominaSchema = z.object({
  archivo: z.string().max(200).default(''),
  filas: z.array(filaNominaSchema).min(1, 'El archivo no trae empleados.').max(3000, 'Máximo 3000 empleados por archivo.'),
  /** Marcar «ya no labora» a los activos que no vienen en el archivo. */
  bajas: z.boolean().default(false),
  /** Los que hoy son empleados de otra empresa: true = se pasan a esta. */
  mover: z.boolean().default(false),
  /** empresas-7: la nómina recibida por el portal que se está aplicando (queda «aplicada»). */
  recibida: z.number().int().positive().optional(),
});
export type ImportarNomina = z.infer<typeof importarNominaSchema>;

/** Resultado de revisar una fila antes de importar. */
export interface FilaRevisada {
  fila: number; nombre: string; documento: string;
  accion: 'nuevo' | 'vincular' | 'actualizar' | 'mover' | 'omitir';
  errores: string[]; avisos: string[]; paciente_id: number | null; otra_empresa: string | null;
}
export interface PreviaNomina { filas: FilaRevisada[]; resumen: Record<FilaRevisada['accion'], number>; bajas: number }
export interface LoteNomina {
  id: number; archivo: string; fecha: string; por: string; nuevos: number; vinculados: number; actualizados: number; omitidos: number; bajas: number;
  deshecho: string | null;
}
