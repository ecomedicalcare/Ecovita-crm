import type { ClasifEval } from './evaluaciones.js';
import { UMBRALES_RS0, type UmbralesRs } from './reporte-salud-cfg.js';

/**
 * Reporte de salud · salud ocupacional (reporte-salud-1). Reglas de includes/reporte-salud-logica.php del CRM, una sola
 * vez para la pantalla, el PDF y (después) el correo y Eco: clasificación, rangos, índice de salud, prioritarios,
 * recomendaciones, estudios pendientes y capítulos CIE-10. Decisiones de Carlos (21-nov-2026): solo finalizadas y una
 * persona = su última evaluación por defecto; índice con pesos 100/75/45/15.
 */
export type EstadoRs = 'finalizado' | 'borrador' | 'todos';
export interface FiltrosRs {
  empresa: number; desde: string; hasta: string; sexo: '' | 'M' | 'F'; edad_desde: number; edad_hasta: number;
  /** Por defecto solo firmadas; «todos» = firmadas y borradores (las anuladas nunca cuentan). */
  estado: EstadoRs;
  /** Auditoría: todas las evaluaciones del período en vez de una por persona. */
  todas: boolean;
  /** «interno» (todo) o «empresa» (anonimizado según la autorización de cada paciente, M1). */
  modo: 'interno' | 'empresa';
}
export const FILTROS_RS0: FiltrosRs = { empresa: 0, desde: '', hasta: '', sexo: '', edad_desde: 0, edad_hasta: 0, estado: 'finalizado', todas: false, modo: 'interno' };

/** Lo que la API lee de cada evaluación (solo las columnas que el reporte usa). */
export interface EvalRs {
  id: number; codigo: string; paciente_id: number; nombre: string; apellido: string; sexo: string; edad: number | null;
  empresa: string | null; empresa_id: number | null; estado: string; fecha: string;
  ant: Record<string, boolean>; pas: number | null; pad: number | null; imc: number | null; medicamentos: string;
  habitos: Record<'tabaco' | 'alcohol' | 'drogas', { si: boolean; detalle: string }>; actividad: string;
  estudios: Record<string, { pedido: boolean; resultado: string }>;
  diagnosticos: { codigo: string; nombre: string }[]; recomendados: string[]; aptitud: string | null;
  /** Autorización del paciente para la empresa (aut_estudios, aut_aptitud, aut_no_autoriza). */
  aut: { estudios: boolean; aptitud: boolean; no: boolean };
}

export const CLASIF_RS: Record<ClasifEval, { t: string; plural: string; tono: 'ok' | 'danger' | 'info' | 'warn'; ico: string; color: string }> = {
  sano: { t: 'Sano', plural: 'Sanos', tono: 'ok', ico: 'circle-check', color: '#16a34a' },
  tratado: { t: 'Tratado', plural: 'Tratados', tono: 'info', ico: 'pill', color: '#0891b2' },
  referido: { t: 'Referido', plural: 'Requieren especialista', tono: 'warn', ico: 'stethoscope', color: '#d97706' },
  enfermo_sin_tratamiento: { t: 'Enfermo sin tratamiento', plural: 'Enfermos sin tratamiento', tono: 'danger', ico: 'triangle-alert', color: '#dc2626' },
};
export const ORDEN_CLASIF: ClasifEval[] = ['sano', 'tratado', 'referido', 'enfermo_sin_tratamiento'];

/** Antecedentes que cuentan como enfermedad (so_catalogoEnfermedades). */
export const ENFERMEDADES_RS: [string, string][] = [
  ['ant_hipertension', 'Hipertensión arterial'], ['ant_diabetes', 'Diabetes mellitus'], ['ant_cardiaca', 'Enfermedad cardíaca'],
  ['ant_respiratoria', 'Enfermedad respiratoria'], ['ant_renal', 'Enfermedad renal'], ['ant_hepatica', 'Enfermedad hepática'],
  ['ant_infecciosas', 'Enfermedad infecciosa'],
];
const SIN_MED = ['ninguno', 'ningún', 'no', 'negado', 'n/a', 'na', 'ninguna'];
export const conTratamiento = (t: string) => { const x = t.trim().toLowerCase(); return x !== '' && !SIN_MED.includes(x); };

/** ¿Requiere especialista? (PA ≥ 160/100 o IMC ≥ 35 de fábrica; configurable, M2). */
export const esReferidoRs = (e: Pick<EvalRs, 'pas' | 'pad' | 'imc'>, u: UmbralesRs = UMBRALES_RS0) => (e.pas ?? 0) >= u.pa_sis || (e.pad ?? 0) >= u.pa_dia || (e.imc ?? 0) >= u.imc;
/** Regla del CRM: requiere especialista → referido; sin antecedentes → sano; con medicamentos → tratado; si no, enfermo sin tratamiento. */
export function clasificarRs(e: Pick<EvalRs, 'ant' | 'pas' | 'pad' | 'imc' | 'medicamentos'>, u: UmbralesRs = UMBRALES_RS0): ClasifEval {
  if (esReferidoRs(e, u)) return 'referido';
  if (!ENFERMEDADES_RS.some(([k]) => e.ant[k])) return 'sano';
  return conTratamiento(e.medicamentos) ? 'tratado' : 'enfermo_sin_tratamiento';
}

export const RANGOS_EDAD = ['Menor de 18', '18-25', '26-35', '36-45', '46-55', '56+', 'Sin dato'] as const;
export function rangoEdad(e: number | null): (typeof RANGOS_EDAD)[number] {
  if (e == null) return 'Sin dato';
  return e < 18 ? 'Menor de 18' : e <= 25 ? '18-25' : e <= 35 ? '26-35' : e <= 45 ? '36-45' : e <= 55 ? '46-55' : '56+';
}
export const CATS_IMC = ['Bajo peso', 'Normal', 'Sobrepeso', 'Obesidad I', 'Obesidad II', 'Obesidad III'] as const;
export function categoriaImcRs(imc: number | null): (typeof CATS_IMC)[number] | null {
  if (!imc || imc <= 0) return null;
  return imc < 18.5 ? 'Bajo peso' : imc < 25 ? 'Normal' : imc < 30 ? 'Sobrepeso' : imc < 35 ? 'Obesidad I' : imc < 40 ? 'Obesidad II' : 'Obesidad III';
}
export const CATS_PRESION = ['Normal', 'Elevada', 'HTA Etapa 1', 'HTA Etapa 2', 'Crisis hipertensiva'] as const;
export function categoriaPresion(s: number | null, d: number | null): (typeof CATS_PRESION)[number] | null {
  const a = s ?? 0, b = d ?? 0;
  if (!a && !b) return null;
  return a >= 180 || b >= 110 ? 'Crisis hipertensiva' : a >= 140 || b >= 90 ? 'HTA Etapa 2' : a >= 130 || b >= 80 ? 'HTA Etapa 1' : a >= 120 ? 'Elevada' : 'Normal';
}

/** Índice de salud empresarial (0–100) con su escala. Pesos aprobados: 100/75/45/15 (configurables, M2). */
export const PESOS_INDICE: Record<ClasifEval, number> = UMBRALES_RS0.pesos;
export const ESCALA_INDICE: [number, string, string, string][] = [ // [desde, nivel, rango, color]
  [95, 'Excelente', '95–100', '#16a34a'], [80, 'Muy bueno', '80–94', '#65a30d'], [70, 'Bueno', '70–79', '#0891b2'], [60, 'Regular', '60–69', '#d97706'], [0, 'Crítico', '0–59', '#dc2626'],
];
export function indiceSalud(kpi: Record<ClasifEval, number>, total: number, pesos: Record<ClasifEval, number> = PESOS_INDICE): { valor: number; nivel: string; color: string } | null {
  if (!total) return null;
  const valor = Math.round((ORDEN_CLASIF.reduce((s, k) => s + kpi[k] * pesos[k], 0) / total) * 10) / 10;
  const [, nivel, , color] = ESCALA_INDICE.find(([d]) => valor >= d)!;
  return { valor, nivel, color };
}

/**
 * Estudios del reporte (M4): los 14 del CRM y el toxicológico. Un estudio pedido sin resultado está pendiente (el
 * resultado puede estar escrito o en las pruebas de la evaluación); además, los «estudios complementarios» que el médico
 * recomendó en la post-evaluación.
 */
export const ESTUDIOS_RS: [string, string][] = [
  ['est_hemograma', 'Hemograma completo'], ['est_glicemia', 'Glicemia'], ['est_orina', 'Examen general de orina'], ['est_urea', 'Urea'],
  ['est_creatinina', 'Creatinina'], ['est_tgo', 'TGO (AST)'], ['est_tgp', 'TGP (ALT)'], ['est_lipidico', 'Perfil lipídico'],
  ['est_tiroideo', 'Perfil tiroideo'], ['est_serologias', 'Serologías'], ['est_rx_torax', 'Radiografía de tórax'], ['est_ecg', 'Electrocardiograma'],
  ['est_ecografia', 'Ecografía'], ['est_tipificacion', 'Tipificación sanguínea'], ['est_tox', 'Prueba toxicológica'],
];
export function estudiosPendientes(e: Pick<EvalRs, 'estudios' | 'recomendados'>): string[] {
  const p = ESTUDIOS_RS.filter(([k]) => e.estudios[k]?.pedido && !e.estudios[k]!.resultado.trim()).map(([, n]) => n);
  for (const r of e.recomendados) if (r.trim() && !p.includes(r.trim())) p.push(r.trim());
  return p;
}

/** Capítulo CIE-10 de un código (M3). */
const CAPITULOS: [string, string][] = [
  ['A00', 'Infecciosas y parasitarias'], ['C00', 'Tumores'], ['D50', 'Sangre e inmunidad'], ['E00', 'Endocrinas y metabólicas'],
  ['F00', 'Mentales y del comportamiento'], ['G00', 'Sistema nervioso'], ['H00', 'Ojo'], ['H60', 'Oído'], ['I00', 'Circulatorio'],
  ['J00', 'Respiratorio'], ['K00', 'Digestivo'], ['L00', 'Piel'], ['M00', 'Osteomuscular'], ['N00', 'Genitourinario'], ['O00', 'Embarazo y parto'],
  ['P00', 'Perinatales'], ['Q00', 'Congénitas'], ['R00', 'Síntomas y hallazgos'], ['S00', 'Traumatismos'], ['V01', 'Causas externas'],
  ['Z00', 'Factores que influyen en la salud'],
];
export function capituloCie10(codigo: string): string {
  const c = codigo.trim().toUpperCase().slice(0, 3);
  if (!/^[A-Z]\d\d$/.test(c)) return 'Sin capítulo';
  let cap = 'Sin capítulo';
  for (const [desde, n] of CAPITULOS) if (c >= desde) cap = n;
  return cap;
}

/** «Losartán 50 mg, aspirina y metformina» → nombres (aproximado: es texto libre). */
export function parsearMedicamentos(t: string): string[] {
  if (!conTratamiento(t)) return [];
  return t.split(/[,;\n/]+| y (?=[A-Za-zÁÉÍÓÚáéíóúñÑ])/).map((p) => p.trim().replace(/\s+/g, ' ')).filter((p) => p.length >= 3)
    .map((p) => p.toLowerCase().replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase()));
}
