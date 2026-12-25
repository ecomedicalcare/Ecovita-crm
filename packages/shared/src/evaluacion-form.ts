import type { ExtraEval } from './evaluacion-extra.js';
import type { UmbralesEval } from './evaluacion-motor.js';
import { ANT_EPI, ANT_FAMILIARES, ANT_HABITOS, ANT_PERSONALES, EXAMEN_EVAL, TOXICOLOGICAS, VACUNAS_EVAL, estudiosGrupos, type MotivoEval } from './evaluacion-campos.js';

/**
 * Tipos de cada campo del formulario (evCamposTipos del CRM): con esto la API acepta solo columnas conocidas y
 * convierte cada valor a su tipo. Los demás (estado, médico, empresa, vigencia, motivo) los decide el guardado.
 */
const ANTS = [...ANT_PERSONALES, ...ANT_FAMILIARES, ...ANT_HABITOS, ...ANT_EPI].map(([c]) => c);
const ESTUDIOS = estudiosGrupos().flatMap(([, , l]) => l.map(([c]) => c));
export const CAMPOS_EVAL = {
  bool: [...ANTS, ...VACUNAS_EVAL.map(([c]) => c), ...ESTUDIOS, 'gineco_aplica', 'gineco_citologia_vigente', 'aut_estudios', 'aut_aptitud', 'aut_no_autoriza'],
  texto: [
    'firma_paciente', 'medicamentos_actuales', 'ant_otros', 'antfam_otros', 'epi_observaciones', 'vac_otras', 'est_otros', 'observaciones_medicas',
    ...EXAMEN_EVAL.map(([c]) => c), 'gineco_metodo_planificacion', 'gineco_observaciones',
    'lab_empresa_nombre', 'lab_puesto', 'lab_departamento', 'lab_contacto', 'lab_contacto_cargo', 'lab_correo', 'lab_telefono',
    'aut_destinatario', 'aut_correo', 'aptitud_restricciones', 'impresion_clinica', 'est_tox_otro', 'est_img_otros', 'est_obs',
    ...ANTS.map((c) => `${c}_desc`), ...ESTUDIOS.map((c) => `${c}_resultado`),
  ],
  entero: ['sv_presion_sistolica', 'sv_presion_diastolica', 'sv_fc', 'sv_fr', 'gineco_menarquia_edad', 'sv_spo2'],
  real: ['sv_temperatura', 'sv_peso', 'sv_talla', 'sv_imc'],
  fecha: ['gineco_fum', 'gineco_citologia_fecha'],
  conteo: ['gineco_gestas', 'gineco_partos', 'gineco_abortos'],
} as const;
/** Largo máximo de cada texto (los maxlength del formulario). */
export const LARGO_EVAL: Record<string, number> = {
  medicamentos_actuales: 1000, observaciones_medicas: 2000, ant_otros: 500, antfam_otros: 500, epi_observaciones: 500, gineco_observaciones: 500,
  gineco_metodo_planificacion: 255, vac_otras: 255, firma_paciente: 255, aut_correo: 150,
  ...Object.fromEntries(['empresa_nombre', 'puesto', 'departamento', 'contacto', 'contacto_cargo', 'correo', 'telefono'].map((c) => [`lab_${c}`, 150])),
  ...Object.fromEntries(ANTS.map((c) => [`${c}_desc`, 255])),
  est_obs: 1000, aptitud_restricciones: 1000, impresion_clinica: 500, aut_destinatario: 200,
};
export const NEGABLES_EVAL = {
  ant_negados: ANT_PERSONALES.map(([c]) => c), antfam_negados: ANT_FAMILIARES.map(([c]) => c), epi_negados: [...ANT_HABITOS, ...ANT_EPI].map(([c]) => c),
} as const;
export const TOX_CAMPOS = TOXICOLOGICAS.map(([c]) => c);

/** Valores del formulario: columna → valor (los negados y las vacunas van como listas separadas por coma, como en la base). */
export type ValoresEval = Record<string, string | number | boolean | null>;

export interface MedicoEval { id: number; nombre: string; titulo: string; especialidad: string; exequatur: string; sexo: string }
export interface EmpresaEval { id: number; nombre: string; nombre_comercial: string; rnc: string; telefono: string; email: string; direccion: string;
  contacto_nombre: string; contacto_cargo: string; contacto_email: string; contacto_telefono: string }
export interface PacienteFormEval { id: number; nombre: string; apellido: string; cedula: string; pasaporte: string; fecha_nacimiento: string | null; edad: number | null;
  sexo: string; telefono: string; email: string; direccion: string; foto: string | null; empresa_id: number | null }

export interface FormEval {
  id: number; codigo: string; estado: 'nuevo' | 'solicitada' | 'borrador' | 'finalizado' | 'anulado'; soloLectura: boolean;
  paciente: PacienteFormEval; valores: ValoresEval; extra: ExtraEval; motivo: MotivoEval; peso_unidad: 'kg' | 'lbs';
  medico_firma_id: number | null; empresa_id: number | null; dias_vigencia: number; fecha_vencimiento: string | null; dias_restantes: number | null;
  medicos: MedicoEval[]; empresas: EmpresaEval[];
  cfg: { aptSiempre: boolean; toxNormal: string; clinica: string; textos: { declaracion: string; autorizacion: string; confidencial: string }; vigDefecto: number; umbrales: UmbralesEval };
  perm: { crear: boolean; eliminar: boolean; empresas: boolean; legales: boolean; crearLegal: boolean; config: boolean; /** Enviar al paciente o a la empresa (fin-13). */ entregar: boolean };
  /** «Completar y firmar» (evaluacion-2c): quién y cuándo la firmó. */
  firmado: { en: string; por: string } | null;
  /** La cita de la Agenda que la pidió (evaluacion-4). */
  cita: { id: number; fecha: string; estudio: string } | null;
  doc_id: number | null; plantillaConsentimiento: number | null; notas: number;
  /** Nueva (fcu-2 · N2): cuántos datos llegaron de la Historia clínica del paciente; null si no tiene o no aportó nada. */
  desde_hc?: { hc_id: number; numero: string; campos: number } | null;
  /** Cuándo se guardó por última vez: vuelve en GuardarEval para no pisar lo que otra persona guardó mientras tanto. */
  version?: string;
}
export interface GuardarEval {
  id?: number; paciente_id: number; estado: 'borrador' | 'finalizado'; valores: ValoresEval; extra: ExtraEval; motivo: MotivoEval; peso_unidad: 'kg' | 'lbs';
  medico_firma_id: number | null; empresa_id: number | null; vigencia_dias: number; actividad_fisica: string; aptitud: string; guardar_empresa?: boolean;
  /** Sin versión no se comprueba (así «guardar encima» lo decide la persona). */
  version?: string;
}
export interface RespGuardarEval { ok: true; version?: string; id: number; codigo: string; estado: string; msg: string; empresa_completada: number;
  /** Al firmar: la historia clínica que se prellenó (evaluacion-4). */
  historia?: { numero: string; nueva: boolean; datos: number; alergias: number; vacunas: number; medicamentos: number; consulta: boolean } | null }
export interface FirmaMedicoEval { firma: string | null; sello: string | null; sello_forma: string }
