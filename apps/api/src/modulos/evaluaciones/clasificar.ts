import { UMBRALES_EVAL, type ClasifEval, type UmbralesEval } from '@ecovita/shared';

const s = (x: unknown) => (x == null ? '' : String(x));
const ENFERMEDADES = ['ant_hipertension', 'ant_diabetes', 'ant_cardiaca', 'ant_respiratoria', 'ant_renal', 'ant_hepatica', 'ant_infecciosas'];
const SIN_MED = ['ninguno', 'ningún', 'no', 'negado', 'n/a', 'na', 'ninguna'];

/**
 * Clasificación de la lista: referido > sano > tratado > enfermo sin tratamiento. Con la presión en «Hipertensión grado 2»
 * (140/90 de fábrica, el mismo umbral que usa el formulario) sale «Referido»: antes un 150/95 salía «Sano» mientras el
 * formulario pedía referirlo (Carlos, 25-dic-2026).
 */
export function clasificar(r: Record<string, unknown>, u: Pick<UmbralesEval, 'pa_e1'> = UMBRALES_EVAL): ClasifEval {
  const ant = ENFERMEDADES.some((k) => r[k] === true || Number(r[k]) === 1);
  const sis = Number(r.sv_presion_sistolica) || 0, dia = Number(r.sv_presion_diastolica) || 0, imc = Number(r.sv_imc) || 0;
  if (sis >= u.pa_e1[0] || dia >= u.pa_e1[1] || imc >= 35) return 'referido';
  if (!ant) return 'sano';
  const m = s(r.medicamentos_actuales).trim().toLowerCase();
  return m && !SIN_MED.includes(m) ? 'tratado' : 'enfermo_sin_tratamiento';
}
