/** Catálogos de la historia clínica (includes/hc_helpers.php) que usa el PDF del expediente. */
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
/** Signos vitales: clave → [etiqueta, unidad, normal bajo, normal alto, decimales] (hc_signos_def). */
export const SIGNOS: Record<string, [string, string, number | null, number | null, number]> = {
  presion_sistolica: ['PA sistólica', 'mmHg', 90, 139, 0],
  presion_diastolica: ['PA diastólica', 'mmHg', 60, 89, 0],
  frecuencia_cardiaca: ['Frec. cardíaca', 'lpm', 60, 100, 0],
  frecuencia_resp: ['Frec. respiratoria', 'rpm', 12, 20, 0],
  temperatura: ['Temperatura', '°C', 36.0, 37.5, 1],
  saturacion_o2: ['Saturación O2', '%', 95, 100, 0],
  peso: ['Peso', 'kg', null, null, 1],
  talla: ['Talla', 'cm', null, null, 1],
  glucosa: ['Glucosa', 'mg/dL', 70, 140, 0],
  perimetro_abdominal: ['Perímetro abdominal', 'cm', null, null, 1],
};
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
