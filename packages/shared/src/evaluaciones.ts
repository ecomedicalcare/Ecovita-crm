/**
 * Evaluación médica: lista, pulso en vivo y panel lateral
 * con la línea de tiempo del paciente. Los datos clínicos de la clasificación nunca viajan al navegador: solo el resultado.
 */
export type EstadoEval = 'solicitada' | 'borrador' | 'finalizado' | 'anulado';
/** Clasificación clínica (misma regla del Reporte de Salud: so_clasificarEvaluacion). */
export type ClasifEval = 'sano' | 'enfermo_sin_tratamiento' | 'tratado' | 'referido';
export type PestanaEval = 'todas' | 'solicitada' | 'borrador' | 'finalizado' | 'por_vencer' | 'vencida' | 'anulado';
export const PESTANAS_EVAL: readonly PestanaEval[] = ['todas', 'solicitada', 'borrador', 'finalizado', 'por_vencer', 'vencida', 'anulado'];
/** Días que se consideran «por vencer» (el mismo umbral de Certificados). */
export const DIAS_POR_VENCER_EVAL = 15;

export interface PacienteEval { id: number; nombre: string; apellido: string; cedula: string; pasaporte: string; sexo: string; email: string }
export interface EvalFila {
  /** fin-13g: el cobro de su orden (null sin orden, de antes de fin-13 o con fin-13 apagado). */
  cobro?: import('./cobro-clinico.js').CobroFila | null;
  id: number; codigo: string; estado: EstadoEval; creado: string; dias_vigencia: number | null; fecha_vencimiento: string | null;
  dias_restantes: number | null; empresa: string | null; empresa_id: number | null; medico: string | null; medico_sexo: string | null;
  clasificacion: ClasifEval | null; doc_id: number | null; tiene_evolucion: boolean; paciente: PacienteEval;
}
export interface PaginaEval {
  items: EvalFila[]; total: number; page: number; pages: number; per: number; desde_n: number; hasta_n: number;
}
export interface PulsoEval {
  kpi: { hoy: number; hoy_fin: number; mes: number; mes_ant: number; borradores: number; finalizados: number; total: number };
  vigencia: { vigente: number; por_vencer: number; vencida: number; sin: number };
  /** 30 días (más viejo primero): fecha, finalizadas y borradores. */
  serie: { d: string; f: number; b: number }[];
  top_empresas: { id: number; nombre: string; n: number }[];
  tabs: Record<PestanaEval, number>;
}
export interface OpcionesEval {
  perm: { crear: boolean; eliminar: boolean; empresas: boolean; papelera: boolean; legales: boolean; crearLegal: boolean; config: boolean; /** Enviar al paciente o a la empresa (fin-13). */ entregar: boolean; crearPaciente: boolean };
  medicos: { id: number; nombre: string; apellido: string; sexo: string | null }[];
  empresas: { id: number; nombre: string }[];
  /** Plantilla «Consentimiento informado» (slug consentimiento_informado) para firmar desde una evaluación. */
  plantillaConsentimiento: number | null;
}

export interface NotaLinea { id: number; codigo: string; evaluacion_id: number; fecha: string | null; estado: string; evolucion: string; analisis: string; medico: string | null; medico_sexo: string | null }
export interface ArchivoLinea { id: number; nombre: string; ext: string; categoria: string; fecha: string | null }
export interface EvalLinea {
  id: number; codigo: string; estado: EstadoEval; creado: string; dias_vigencia: number | null; fecha_vencimiento: string | null; dias_restantes: number | null;
  empresa: string | null; medico: string | null; medico_sexo: string | null; clasificacion: ClasifEval | null; doc_id: number | null;
  conclusion: string; aptitud: string; notas: NotaLinea[]; archivos: ArchivoLinea[];
}
export interface LineaTiempoEval {
  paciente: { id: number; nombre: string; apellido: string; cedula: string; pasaporte: string; sexo: string; edad: number | null; telefono: string; email: string };
  evaluaciones: EvalLinea[];
}
export interface PacienteBuscaEval { id: number; nombre: string; apellido: string; cedula: string; pasaporte: string; codigo: string; sexo: string; edad: number | null; evaluaciones: number;
  /** La evaluación «solicitada» desde la Agenda que espera al médico (evaluacion-4): se completa esa en vez de crear otra. */
  solicitada?: { id: number; codigo: string } | null }
