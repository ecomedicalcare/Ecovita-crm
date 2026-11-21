import type { ClaveVital, EvolNota } from './notas-evolucion.js';

/**
 * Textos de la nota de evolución (neTextosDefault y neFrasesPredeterminadas del CRM): una nota nueva ya viene redactada
 * dentro de parámetros normales para que el médico solo edite lo que se aparte; Análisis y Plan tienen una variante por
 * evolución. Las frases rápidas se cambian en Configuraciones (`notaevol_frases`, {sección: {etiqueta: texto}}).
 */
export type SeccionSoap = 'subjetivo' | 'objetivo' | 'analisis' | 'plan';
export const SECCIONES_SOAP: [SeccionSoap, string, string][] = [
  ['subjetivo', 'Subjetivo', 'Motivo de la consulta y evolución referida por el paciente'],
  ['objetivo', 'Objetivo', 'Hallazgos del examen físico'],
  ['analisis', 'Análisis / impresión clínica', 'Obligatorio para firmar'],
  ['plan', 'Plan / indicaciones', 'Tratamiento, estudios, recomendaciones y control'],
];

export interface CtxTextos { edad: string; sexo: string; origen: string; proximo: string }
export interface TextosNota { subjetivo: string; objetivo: string; analisis: Record<EvolNota, string>; plan: Record<EvolNota, string> }

const fdo = (f: string) => (/^\d{4}-\d{2}-\d{2}$/.test(f) ? f.split('-').reverse().join('/') : '');
/** La frase del Plan que cambia con el próximo control. */
export const fraseControl = (proximo: string) => (fdo(proximo) ? `Control médico el <strong>${fdo(proximo)}</strong>` : 'Control médico según indicación');

export function textosNota(c: CtxTextos): TextosNota {
  const pac = c.sexo === 'F' ? 'femenina' : c.sexo === 'M' ? 'masculino' : '';
  const enc = `Paciente${pac ? ` ${pac}` : ''}${c.edad ? ` de ${c.edad}` : ''}`;
  const ctrl = fraseControl(c.proximo);
  const alarma = '<li><strong>Signos de alarma:</strong> acudir a emergencias ante fiebre persistente, dificultad para respirar, dolor intenso, sangrado, vómitos persistentes, desmayo o cualquier empeoramiento de los síntomas.</li>';
  const generales = '<li><strong>Medidas generales:</strong> hidratación adecuada, dieta balanceada, actividad física moderada y descanso suficiente.</li>';
  return {
    subjetivo: `<p><strong>Motivo del control:</strong> ${enc}, quien acude a consulta de seguimiento${c.origen ? ` de ${c.origen}` : ''}. Refiere sentirse bien y con evolución favorable desde la última valoración.</p>`
      + '<p><strong>Síntomas actuales:</strong> Niega dolor, fiebre, disnea, tos, palpitaciones, mareos, náuseas, vómitos, alteraciones del tránsito intestinal o urinario, ni otras molestias nuevas.</p>'
      + '<p><strong>Tratamiento:</strong> Refiere cumplir con las indicaciones y la medicación prescritas, sin reacciones adversas.</p>'
      + '<p><strong>Hábitos:</strong> Alimentación, hidratación y descanso dentro de lo habitual.</p>',
    objetivo: '<p><strong>Estado general:</strong> Paciente en buen estado general, alerta, consciente y orientado en tiempo, espacio y persona. Bien hidratado, afebril, sin signos de dificultad respiratoria ni de dolor agudo.</p>'
      + '<p><strong>Cardiopulmonar:</strong> Ruidos cardíacos rítmicos, de buena intensidad, sin soplos. Murmullo vesicular conservado en ambos campos pulmonares, sin ruidos agregados.</p>'
      + '<p><strong>Abdomen:</strong> Blando, depresible, no doloroso a la palpación, sin masas ni visceromegalias; ruidos hidroaéreos presentes.</p>'
      + '<p><strong>Extremidades:</strong> Sin edema, pulsos periféricos presentes y simétricos, llenado capilar menor de 2 segundos.</p>'
      + '<p><strong>Neurológico:</strong> Sin déficit focal; marcha y fuerza conservadas.</p>',
    analisis: {
      mejora: `<p>${enc} con <strong>evolución clínica favorable</strong>: mejoría sintomática respecto a la valoración anterior, con signos vitales y examen físico dentro de parámetros normales. Buena respuesta al manejo instaurado y sin complicaciones asociadas.</p>`,
      estable: `<p>${enc} con <strong>evolución clínica estable</strong>, sin cambios significativos respecto a la valoración anterior. Signos vitales y examen físico dentro de parámetros normales, sin datos de complicación ni de descompensación.</p>`,
      empeora: `<p>${enc} con <strong>evolución clínica desfavorable</strong>: empeoramiento de los síntomas respecto a la valoración anterior. Describa aquí los hallazgos que sustentan el deterioro, el diagnóstico presuntivo y los factores asociados.</p>`,
    },
    plan: {
      mejora: `<ol><li><strong>Continuar</strong> el manejo y la medicación actuales, sin modificaciones.</li>${generales}${alarma}<li>${ctrl} para reevaluar la evolución.</li></ol>`,
      estable: `<ol><li><strong>Continuar</strong> el manejo y la medicación actuales.</li>${generales}${alarma}<li>${ctrl} para reevaluar la evolución.</li></ol>`,
      empeora: `<ol><li><strong>Ajustar el tratamiento</strong> según los hallazgos (especifique cambios de medicación y dosis).</li><li><strong>Solicitar estudios complementarios</strong> que permitan aclarar la causa del deterioro.</li><li>Considerar interconsulta con el especialista que corresponda.</li>${alarma}<li>${ctrl} <strong>en un plazo corto</strong> (48–72 horas) o antes si empeora.</li></ol>`,
    },
  };
}

export type FrasesNota = Record<SeccionSoap, Record<string, string>>;
export const FRASES_NOTA0: FrasesNota = {
  subjetivo: {
    'Asintomático': 'Paciente asintomático, sin molestias nuevas desde la última evaluación.',
    'Dolor': 'Refiere dolor de intensidad ___/10, localizado en ___, de ___ días de evolución, que ___ con el reposo.',
    'Fiebre': 'Refiere sensación febril intermitente de ___ días de evolución, sin escalofríos.',
    'Tos / respiratorio': 'Refiere tos ___ (seca/productiva) y ___ (con/sin) dificultad para respirar.',
    'Digestivo': 'Refiere náuseas ___ (con/sin) vómitos, y ___ deposiciones al día de consistencia ___.',
    'Mejoría': 'Refiere mejoría franca de los síntomas con el tratamiento indicado.',
    'Adherencia': 'Refiere buena adherencia al tratamiento y a las indicaciones médicas.',
  },
  objetivo: {
    'Examen normal': 'Examen físico sin hallazgos patológicos relevantes.',
    'Afebril': 'Afebril al examen, piel y mucosas hidratadas y bien coloreadas.',
    'Pulmones limpios': 'Murmullo vesicular conservado, sin ruidos agregados.',
    'Cardíaco normal': 'Ruidos cardíacos rítmicos, sin soplos.',
    'Abdomen benigno': 'Abdomen blando, depresible, no doloroso, sin signos de irritación peritoneal.',
    'Sin edema': 'Extremidades sin edema, pulsos presentes y simétricos.',
    'Herida limpia': 'Herida quirúrgica limpia, seca, sin signos de infección.',
  },
  analisis: {
    'Estable': 'Paciente clínicamente estable, sin datos de complicación.',
    'Mejoría': 'Evolución favorable con buena respuesta al tratamiento.',
    'Sin cambios': 'Sin cambios significativos respecto a la valoración anterior.',
    'Control de crónica': 'Patología crónica ___ en control adecuado con el tratamiento actual.',
    'Alta': 'Cumple criterios clínicos para alta médica.',
  },
  plan: {
    'Continuar tratamiento': 'Continuar el tratamiento actual sin modificaciones.',
    'Laboratorios': 'Solicitar laboratorios de control: ___.',
    'Imágenes': 'Solicitar estudio de imágenes: ___.',
    'Interconsulta': 'Interconsulta con ___ para valoración.',
    'Dieta / reposo': 'Dieta ___ y reposo relativo por ___ días.',
    'Signos de alarma': 'Se explican signos de alarma; acudir a emergencias si presenta ___.',
    'Alta con control': 'Alta médica con control ambulatorio en ___ días.',
  },
};
/** Las de Configuraciones reemplazan solo las secciones que traen. */
export function frasesNota(cfg: unknown): FrasesNota {
  const r = { ...FRASES_NOTA0 };
  if (cfg && typeof cfg === 'object') for (const k of Object.keys(r) as SeccionSoap[]) {
    const v = (cfg as Record<string, unknown>)[k];
    if (v && typeof v === 'object' && Object.keys(v).length) r[k] = Object.fromEntries(Object.entries(v as Record<string, unknown>).slice(0, 20).map(([e, t]) => [String(e).slice(0, 40), String(t).slice(0, 500)]));
  }
  return r;
}

/** «Valores normales»: solo rellena los vacíos (con confirmación: úsese solo si se midió y fue normal). */
export const VITALES_NORMALES: Partial<Record<ClaveVital, number>> = { ta_sistolica: 110, ta_diastolica: 70, fc: 72, fr: 16, temperatura: 36.6, spo2: 98, glucemia: 90, dolor_eva: 0 };
