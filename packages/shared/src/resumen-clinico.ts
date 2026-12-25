/**
 * Resumen clínico del paciente: lo que hay que tener a la vista antes de recetar (fcu-1c, plan del flujo clínico sin
 * duplicados). Antes, Historia, Consultorio y Pacientes decidían cada uno si las alergias estaban registradas, negadas o
 * sin preguntar, y cuáles eran graves. Aquí se decide una vez.
 */
export type EstadoAlergias = 'registradas' | 'niega' | 'sin_registrar';
/** Severidades que se avisan en rojo y piden confirmación al recetar. */
export const SEVERIDADES_GRAVES = ['anafilaxia', 'severa'] as const;
const ORDEN = ['anafilaxia', 'severa', 'moderada', 'leve'];

export function resumenAlergias<A extends { severidad: string }>(alergias: readonly A[], noAplica: readonly string[] = []) {
  const estado: EstadoAlergias = alergias.length ? 'registradas' : noAplica.includes('alergias') ? 'niega' : 'sin_registrar';
  const ordenadas = [...alergias].sort((a, b) => (ORDEN.indexOf(a.severidad) + 1 || 9) - (ORDEN.indexOf(b.severidad) + 1 || 9));
  const graves = alergias.some((a) => (SEVERIDADES_GRAVES as readonly string[]).includes(a.severidad));
  const texto = estado === 'niega' ? 'Niega alergias' : estado === 'sin_registrar' ? 'Alergias sin registrar' : '';
  return { estado, ordenadas, graves, texto };
}
