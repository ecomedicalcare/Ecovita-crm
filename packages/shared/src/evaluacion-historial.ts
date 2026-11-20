/**
 * Evaluación médica · historial por sección (evaluacion-2c parte 2): cada vez que se guarda, qué cambió en cada sección,
 * quién y cuándo (tabla clinico.evaluacion_historial, sql/pg/026). También registra las firmas y reaperturas.
 */
export interface CambioEval { campo: string; antes: string; despues: string }
export interface VersionEval { id: number; seccion: string; fecha: string; usuario: string; tipo: 'cambio' | 'firma' | 'reapertura'; nota: string | null; cambios: CambioEval[] }

/** Sección del formulario a la que pertenece cada columna de clinico.evaluaciones (null = no se registra). */
export function seccionDeCampo(c: string): string | null {
  if (/^motivo_/.test(c)) return 'motivo';
  if (c === 'ant_cirugias' || c === 'ant_cirugias_desc' || c === 'ant_alergias_med' || c === 'ant_alergias_med_desc' || c === 'quirurgicos' || c === 'alergias') return 'quirurgicos';
  if (/^antfam_/.test(c)) return 'familiares';
  if (/^ant_/.test(c)) return 'personales';
  if (/^gineco_/.test(c)) return 'gineco';
  if (c === 'medicamentos_actuales') return 'medicamentos';
  if (/^epi_(tabaquismo|alcoholismo|drogas|actividad_fisica)/.test(c)) return 'habitos';
  if (/^epi_/.test(c)) return 'epi';
  if (c === 'laborales') return 'laborales';
  if (/^vac_/.test(c)) return 'vacunas';
  if (/^sv_(peso|talla|imc)/.test(c)) return 'antropo';
  if (/^sv_/.test(c)) return 'signos';
  if (/^ef_/.test(c)) return 'examen';
  if (c === 'vision') return 'vision';
  if (/^est_/.test(c)) return 'estudios';
  if (c === 'diagnosticos' || c === 'post' || c === 'decisiones') return 'diagnostico';
  if (/^(observaciones_medicas|impresion_clinica|aptitud|aptitud_restricciones|aptitud_det|firma_paciente|aut_)/.test(c)) return 'obs';
  if (/^lab_/.test(c)) return 'datos';
  if (c === 'medico_firma_id' || c === 'empresa_id' || c === 'dias_vigencia') return 'cierre';
  return null; // hallazgos, referidos y pruebas se reparten por su contenido (ver la API)
}
/** Texto corto de un valor para el historial (sin imágenes ni JSON largos). */
export function textoValor(v: unknown): string {
  if (v == null || v === '') return '—';
  if (v === true || v === 't' || v === 1) return 'Sí';
  if (v === false || v === 'f' || v === 0) return 'No';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  if (s.startsWith('data:image')) return '(firma)';
  return s.length > 180 ? `${s.slice(0, 177)}…` : s;
}
