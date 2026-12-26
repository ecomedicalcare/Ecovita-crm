/**
 * Historia clínica (historia-clinica-actions.php · includes/hc_helpers.php del CRM): expediente
 * acumulativo por paciente, consultas en borrador o cerradas (firmadas), antecedentes, alergias, medicación, vacunas y
 * signos vitales. Catálogos iguales a los del CRM; los tipos viajan entre la API y la web.
 */
import { SIGNOS_VITALES, bandaNormalSv, sentidoSv, type ClaveSv } from './signos-vitales.js';
export const TIPOS_CONSULTA: Record<string, [string, string, string]> = {
  primera: ['Primera vez', 'user-plus', '#0d9488'], consulta: ['Consulta', 'stethoscope', '#2563eb'], seguimiento: ['Seguimiento', 'repeat', '#7c3aed'],
  control: ['Control', 'calendar-check', '#0891b2'], resultados: ['Lectura de resultados', 'file-search', '#d97706'], urgencia: ['Urgencia', 'siren', '#dc2626'],
  preventiva: ['Chequeo preventivo', 'shield-check', '#059669'],
  // fcu-3b (N2): la evaluación ocupacional se atiende en el Consultorio; su formulario se abre en «Documentos de esta consulta»
  ocupacional: ['Evaluación ocupacional', 'clipboard-check', '#4f46e5'],
};
/** Los tipos que se eligen al escribir una consulta: «Seguimiento» se unió a «Control» (fcu-4); las viejas lo conservan. */
export const TIPOS_CONSULTA_ELEGIBLES = Object.keys(TIPOS_CONSULTA).filter((k) => k !== 'seguimiento');
export const CONDICIONES_PERSONALES: Record<string, [string, string]> = {
  hipertension: ['Hipertensión arterial', 'heart-pulse'], diabetes: ['Diabetes', 'droplet'], asma: ['Asma', 'wind'], cardiopatia: ['Cardiopatía', 'heart'],
  epilepsia: ['Epilepsia', 'zap'], enf_renal: ['Enfermedad renal', 'bean'], enf_hepatica: ['Enfermedad hepática', 'flask-conical'],
  enf_tiroidea: ['Enfermedad tiroidea', 'activity'], cancer: ['Cáncer', 'ribbon'], vih: ['VIH', 'shield-alert'],
};
export const CONDICIONES_FAMILIARES: Record<string, [string, string]> = {
  hipertension: ['Hipertensión', 'heart-pulse'], diabetes: ['Diabetes', 'droplet'], cardiopatia: ['Cardiopatía', 'heart'], cancer: ['Cáncer', 'ribbon'],
  enf_mental: ['Enfermedad mental', 'brain'], enf_hereditarias: ['Enf. hereditarias', 'dna'],
};
export const HABITOS: Record<string, [string, string]> = { fuma: ['Tabaco', 'cigarette'], consume_alcohol: ['Alcohol', 'wine'], consume_drogas: ['Otras sustancias', 'pill'] };
/** Examen físico por sistemas: [etiqueta, ícono, texto «normal» sugerido]. */
export const SISTEMAS: Record<string, [string, string, string]> = {
  general: ['Estado general', 'user-round', 'Consciente, orientado, hidratado, afebril, sin facies de dolor.'],
  cabeza: ['Cabeza y cuello', 'scan-face', 'Normocéfalo. Cuello móvil, sin adenopatías ni masas; tiroides no palpable.'],
  orl: ['Ojos · ORL · boca', 'eye', 'Pupilas isocóricas reactivas. Orofaringe sin hiperemia. Conductos auditivos permeables.'],
  torax: ['Tórax y pulmones', 'wind', 'Tórax simétrico. Murmullo vesicular presente bilateral, sin agregados.'],
  cardio: ['Cardiovascular', 'heart-pulse', 'Ruidos cardíacos rítmicos, de buena intensidad, sin soplos.'],
  abdomen: ['Abdomen', 'circle-dot', 'Blando, depresible, no doloroso, sin visceromegalias. Ruidos hidroaéreos presentes.'],
  genito: ['Genitourinario', 'venus-and-mars', 'Puño percusión renal negativa bilateral.'],
  extremidades: ['Extremidades', 'footprints', 'Simétricas, sin edema, pulsos periféricos presentes.'],
  neuro: ['Neurológico', 'brain', 'Sin déficit motor ni sensitivo aparente. Marcha conservada.'],
  piel: ['Piel y faneras', 'hand', 'Normocoloreada, sin lesiones.'],
};
/**
 * Signos vitales: [etiqueta, unidad, mínimo aceptado, máximo aceptado, normal bajo, normal alto, decimales].
 * Las cifras salen de la tabla única (signos-vitales.ts, fcu-1; presión con ACC/AHA 2017, Carlos 25-dic-2026): aquí solo
 * quedan las etiquetas cortas de Historia y la clave de cada columna de `clinico.hc_signos_vitales`.
 */
const ETIQUETAS_SIGNO = {
  presion_sistolica: ['PA sistólica', 'ta_sistolica'], presion_diastolica: ['PA diastólica', 'ta_diastolica'],
  frecuencia_cardiaca: ['Frec. cardíaca', 'fc'], frecuencia_resp: ['Frec. respiratoria', 'fr'], temperatura: ['Temperatura', 'temperatura'],
  saturacion_o2: ['Saturación O₂', 'spo2'], peso: ['Peso', 'peso'], talla: ['Talla', 'talla'], glucosa: ['Glucosa', 'glucemia'],
  perimetro_abdominal: ['Perímetro abdominal', 'perimetro_abdominal'],
} as const satisfies Record<string, readonly [string, ClaveSv]>;
type DefSigno = readonly [string, string, number, number, number | null, number | null, number];
/** El normal alto es inclusivo aquí (139 → 119 con ACC/AHA): el límite exclusivo de la tabla única menos un paso. */
function defSigno([etiqueta, clave]: readonly [string, ClaveSv]): DefSigno {
  const d = SIGNOS_VITALES[clave], b = bandaNormalSv(clave), dec = d.paso < 1 ? 1 : 0;
  const ultimo = d.reglas.find(([, e]) => e === 'ok')?.[0] == null;
  const alto = b ? (ultimo ? d.max : Math.round((b[1] - d.paso) * 10) / 10) : null;
  return [etiqueta, d.unidad, d.min, d.max, b ? b[0] : null, alto, dec];
}
export const SIGNOS = Object.fromEntries(Object.entries(ETIQUETAS_SIGNO).map(([k, e]) => [k, defSigno(e)])) as Record<keyof typeof ETIQUETAS_SIGNO, DefSigno>;
/** Clave de la tabla única para cada signo de Historia. */
export const CLAVE_SV_DE_SIGNO = Object.fromEntries(Object.entries(ETIQUETAS_SIGNO).map(([k, [, c]]) => [k, c])) as Record<keyof typeof ETIQUETAS_SIGNO, ClaveSv>;
export type ClaveSigno = keyof typeof SIGNOS;
export const CLAVES_SIGNOS = Object.keys(SIGNOS) as ClaveSigno[];
export type Signos = Record<ClaveSigno, number | null> & { imc: number | null };

export const TIPOS_ALERGIA: Record<string, [string, string]> = {
  medicamento: ['Medicamento', 'pill'], alimento: ['Alimento', 'apple'], ambiental: ['Ambiental', 'leaf'], latex: ['Látex', 'hand'],
  contraste: ['Medio de contraste', 'scan'], otra: ['Otra', 'circle-help'],
};
export const SEVERIDADES: Record<string, [string, string]> = { leve: ['Leve', '#059669'], moderada: ['Moderada', '#d97706'], severa: ['Severa', '#dc2626'], anafilaxia: ['Anafilaxia', '#9f1239'] };
export const VIAS: Record<string, string> = {
  oral: 'Oral', intravenosa: 'Intravenosa', intramuscular: 'Intramuscular', subcutanea: 'Subcutánea', topica: 'Tópica', inhalatoria: 'Inhalatoria',
  sublingual: 'Sublingual', otra: 'Otra',
};
export const FILTROS_HC = ['todos', 'mios', 'borradores', 'control', 'alergias', 'sin_consulta'] as const;
export type FiltroHc = (typeof FILTROS_HC)[number];
export const MOTIVOS_FIN = ['Tratamiento completado', 'Suspendido por el médico', 'Efecto adverso', 'Cambio de medicamento', 'Abandono del paciente'];

/** IMC (peso kg, talla cm), como hc_imc: fuera de 5–120 no se acepta. */
export function imc(peso: number | null | undefined, talla: number | null | undefined): number | null {
  if (!peso || !talla || peso <= 0 || talla < 30) return null;
  const v = Math.round((peso / (talla / 100) ** 2) * 10) / 10;
  return v > 5 && v < 120 ? v : null;
}
export function categoriaImc(v: number | null | undefined): [string, 'ok' | 'warn' | 'danger' | ''] {
  if (v == null) return ['', ''];
  if (v < 18.5) return ['Bajo peso', 'warn'];
  if (v < 25) return ['Normal', 'ok'];
  if (v < 30) return ['Sobrepeso', 'warn'];
  if (v < 35) return ['Obesidad I', 'danger'];
  if (v < 40) return ['Obesidad II', 'danger'];
  return ['Obesidad III', 'danger'];
}
/** «alto» / «bajo» / «ok» según el rango normal del signo ('' si no tiene rango). */
export function banderaSigno(k: ClaveSigno, v: number | null | undefined): '' | 'alto' | 'bajo' | 'ok' {
  return v == null ? '' : sentidoSv(CLAVE_SV_DE_SIGNO[k], v);
}

export interface MedConsulta {
  medicamento: string; medicamento_id?: number | null; principio_activo?: string | null; dosis?: string | null; via?: string | null;
  frecuencia?: string | null; duracion?: string | null; indicaciones?: string | null;
}
export interface DxHc { cie10: string | null; nombre: string }
export interface ConsultaHistoria {
  id: number; historia_clinica_id: number; cita_id: number | null; medico_id: number | null; medico_nombre: string; especialidad: string | null;
  fecha_consulta: string; tipo_consulta: string; estado: 'borrador' | 'cerrada'; motivo_consulta: string | null; enfermedad_actual: string | null;
  tiempo_evolucion: string | null; revision_sistemas: string | null; examen_fisico: string | null; examen_sistemas: Record<string, string>;
  diagnostico_cie10: string | null; diagnostico_nombre: string | null; diagnosticos_otros: DxHc[]; tipo_diagnostico: string | null;
  plan_tratamiento: string | null; indicaciones: string | null; proximo_control: string | null; notas_privadas: string | null;
  /** fcu-4: en un control, cómo evolucionó desde la consulta anterior. */
  estado_evolucion?: string | null;
  tratamientos_borrador: MedConsulta[]; cerrada_en: string | null; n_adendas: number; es_mia: boolean; puede_editar: boolean;
  /** Notas de evolución que siguen a esta consulta (docs/plan-flujo-clinico.md, F1), en orden cronológico. */
  notas_evolucion: { id: number; codigo: string; fecha: string; estado: string; evolucion: string | null }[];
  ve_privadas: boolean; tiene_privadas: boolean; signos: Signos | null;
}
export type * from './historia-tipos.js';
