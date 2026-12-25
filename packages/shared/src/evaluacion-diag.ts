/**
 * Evaluación médica · diagnósticos y post-evaluación (evaluacion-2c, plan de Carlos del 18-nov-2026): los diagnósticos
 * CIE-10 (sugeridos por el motor de hallazgos o buscados por el médico), la post-evaluación (recomendaciones, alertas
 * críticas y estudios complementarios) y las decisiones del médico sobre lo sugerido (confirmar / descartar), que quedan
 * como traza. Van en columnas jsonb de clinico.evaluaciones (sql/pg/025); `limpiarDiagEval` es su única puerta de entrada.
 */
import { quitarEtiquetas } from './evaluacion-texto.js';

export interface DiagnosticoEval { codigo: string; nombre: string; origen: 'auto' | 'medico' }
export interface PostEval { recomendaciones: string[]; alertas: string[]; estudios: string[] }
/** Decisión del médico por clave: hallazgo automático («h:…») o diagnóstico sugerido («dx:…»). */
export type DecisionEval = 'confirmado' | 'descartado';
export type DecisionesEval = Record<string, DecisionEval>;

export const postVacio = (): PostEval => ({ recomendaciones: [], alertas: [], estudios: [] });

/** CIE-10 que usa el motor (nombres oficiales de la OMS en español); el buscador suma el catálogo de Historia clínica. */
export const CIE10_EVAL: Record<string, string> = {
  I10: 'Hipertensión esencial (primaria)', 'R03.0': 'Lectura elevada de la presión arterial, sin diagnóstico de hipertensión',
  'I95.9': 'Hipotensión, no especificada', 'E66.9': 'Obesidad, no especificada', 'R63.4': 'Pérdida anormal de peso',
  'R00.0': 'Taquicardia, no especificada', 'R00.1': 'Bradicardia, no especificada', 'R50.9': 'Fiebre, no especificada',
  'R06.8': 'Otras anormalidades de la respiración y las no especificadas', 'R68.0': 'Hipotermia no asociada con baja temperatura del ambiente',
  'R09.8': 'Otros síntomas y signos especificados que involucran los sistemas circulatorio y respiratorio',
  'H52.7': 'Trastorno de la refracción, no especificado', 'H54.7': 'Disminución de la agudeza visual, sin especificación',
  'H53.5': 'Deficiencias de la visión cromática', 'H91.9': 'Hipoacusia, no especificada', 'H83.3': 'Efectos del ruido sobre el oído interno',
  'R94.2': 'Resultados anormales de estudios funcionales pulmonares', 'E11.9': 'Diabetes mellitus tipo 2, sin complicaciones',
  'R73.0': 'Anormalidades en la prueba de tolerancia a la glucosa (prediabetes)', 'E78.5': 'Hiperlipidemia, no especificada',
  'D64.9': 'Anemia de tipo no especificado', 'D72.8': 'Otros trastornos especificados de los leucocitos',
  'R79.8': 'Otros hallazgos anormales especificados en la química sanguínea', R91: 'Hallazgos anormales en diagnóstico por imagen del pulmón',
  'Z00.0': 'Examen médico general', 'Z02.1': 'Examen preempleo',
};

type O = Record<string, unknown>;
const obj = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {});
const t = (x: unknown, max: number) => quitarEtiquetas(typeof x === 'string' ? x : '').replace(/\s+/g, ' ').trim().slice(0, max);
const lista = (x: unknown, max: number, n: number) => [...new Set((Array.isArray(x) ? x : []).map((y) => t(y, max)).filter(Boolean))].slice(0, n);
export const codigoCie = (x: unknown) => t(x, 10).toUpperCase().replace(/[^A-Z0-9.]/g, '');

/** Deja solo lo conocido, con largos y cantidades máximos. */
export function limpiarDiagEval(e: O) {
  const vistos = new Set<string>();
  const diagnosticos: DiagnosticoEval[] = (Array.isArray(e.diagnosticos) ? e.diagnosticos : []).map(obj)
    .map((d) => ({ codigo: codigoCie(d.codigo), nombre: t(d.nombre, 200), origen: (d.origen === 'auto' ? 'auto' : 'medico') as DiagnosticoEval['origen'] }))
    .filter((d) => d.nombre && !vistos.has(d.codigo || d.nombre) && vistos.add(d.codigo || d.nombre)).slice(0, 20);
  const p = obj(e.post);
  const post: PostEval = { recomendaciones: lista(p.recomendaciones, 300, 30), alertas: lista(p.alertas, 300, 20), estudios: lista(p.estudios, 200, 20) };
  const decisiones: DecisionesEval = {};
  for (const [k, v] of Object.entries(obj(e.decisiones)).slice(-200))
    if (/^(h|dx):[\w.:-]{1,60}$/.test(k) && (v === 'confirmado' || v === 'descartado')) decisiones[k] = v;
  return { diagnosticos, post, decisiones };
}
