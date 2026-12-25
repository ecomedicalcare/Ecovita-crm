import { SIGNOS as SIGNOS_HC } from '@ecovita/shared';
/** Catálogos de la historia clínica que usa el PDF del expediente. */
export const TIPOS_CONSULTA: Record<string, string> = {
  primera: 'Primera vez', consulta: 'Consulta', seguimiento: 'Seguimiento', control: 'Control',
  resultados: 'Lectura de resultados', urgencia: 'Urgencia', preventiva: 'Chequeo preventivo',
};
export const CONDICIONES_PERSONALES: Record<string, string> = {
  hipertension: 'Hipertensión arterial', diabetes: 'Diabetes', asma: 'Asma', cardiopatia: 'Cardiopatía', epilepsia: 'Epilepsia',
  enf_renal: 'Enfermedad renal', enf_hepatica: 'Enfermedad hepática', enf_tiroidea: 'Enfermedad tiroidea', cancer: 'Cáncer', vih: 'VIH',
};
export const CONDICIONES_FAMILIARES: Record<string, string> = {
  hipertension: 'Hipertensión', diabetes: 'Diabetes', cardiopatia: 'Cardiopatía', cancer: 'Cáncer',
  enf_mental: 'Enfermedad mental', enf_hereditarias: 'Enf. hereditarias',
};
export const HABITOS: Record<string, string> = { fuma: 'Tabaco', consume_alcohol: 'Alcohol', consume_drogas: 'Otras sustancias' };
export const ANTECEDENTES_TEXTO: Record<string, string> = {
  otras_enfermedades: 'Otras enfermedades', cirugias_previas: 'Quirúrgicos', traumaticos: 'Traumáticos',
  transfusiones: 'Transfusionales', hospitalizaciones: 'Hospitalizaciones', habitos_detalle: 'Hábitos',
};
export const SISTEMAS: Record<string, string> = {
  general: 'Estado general', cabeza: 'Cabeza y cuello', orl: 'Ojos · ORL · boca', torax: 'Tórax y pulmones', cardio: 'Cardiovascular',
  abdomen: 'Abdomen', genito: 'Genitourinario', extremidades: 'Extremidades', neuro: 'Neurológico', piel: 'Piel y faneras',
};
export const VIAS: Record<string, string> = {
  oral: 'Oral', intravenosa: 'Intravenosa', intramuscular: 'Intramuscular', subcutanea: 'Subcutánea',
  topica: 'Tópica', inhalatoria: 'Inhalatoria', sublingual: 'Sublingual', otra: 'Otra',
};
/** Signos vitales: clave → [etiqueta, unidad, normal bajo, normal alto, decimales], de la tabla única (fcu-1). */
export const SIGNOS: Record<string, [string, string, number | null, number | null, number]> = Object.fromEntries(
  Object.entries(SIGNOS_HC).map(([k, [l, u, , , nb, na, dec]]) => [k, [l, u, nb, na, dec]]),
);
/** Orden de severidad de las alergias (FIELD(severidad, 'anafilaxia','severa','moderada','leve')). */
export const SEVERIDADES = ['anafilaxia', 'severa', 'moderada', 'leve'];

export function imcCategoria(imc: number): string {
  if (imc < 18.5) return 'Bajo peso';
  if (imc < 25) return 'Normal';
  if (imc < 30) return 'Sobrepeso';
  if (imc < 35) return 'Obesidad I';
  if (imc < 40) return 'Obesidad II';
  return 'Obesidad III';
}
