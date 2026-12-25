import { ANT_EPI, ANT_FAMILIARES, ANT_HABITOS, ANT_PERSONALES, EXAMEN_EVAL, RANGOS_EVAL, VACUNAS_EVAL, estudiosGrupos } from '@ecovita/shared';

/** Nombre de cada columna para el historial: el mismo que se lee en el formulario (salía «ant hta desc»). */
const FIJOS: Record<string, string> = {
  hallazgos: 'Hallazgos', referidos: 'Referidos', quirurgicos: 'Cirugías', alergias: 'Alergias', laborales: 'Antecedentes laborales', vision: 'Agudeza visual', diagnosticos: 'Diagnósticos',
  decisiones: 'Hallazgos confirmados o descartados', post: 'Post-evaluación', aptitud: 'Aptitud', aptitud_det: 'Tipo de aptitud y restricciones', aptitud_restricciones: 'Otras restricciones o recomendaciones',
  'pruebas.audio': 'Audiometría', 'pruebas.espiro': 'Espirometría', 'pruebas.lab': 'Valores de laboratorio', 'pruebas.rx': 'Rayos X',
  ant_negados: 'Antecedentes que niega', antfam_negados: 'Familiares que niega', epi_negados: 'Hábitos y riesgos que niega', vac_negados: 'Vacunas negadas', vac_pendientes: 'Vacunas pendientes', vac_otras: 'Otras vacunas',
  ant_otros: 'Otros antecedentes', antfam_otros: 'Otros antecedentes familiares', medicamentos_actuales: 'Medicamentos', epi_observaciones: 'Observaciones', epi_actividad_fisica: 'Actividad física', sv_imc: 'IMC',
  gineco_aplica: '¿Aplica?', gineco_fum: 'Última menstruación (FUM)', gineco_gestas: 'Gestas', gineco_partos: 'Partos', gineco_abortos: 'Abortos', gineco_citologia_vigente: 'Citología vigente',
  gineco_citologia_fecha: 'Fecha de la última citología', gineco_metodo_planificacion: 'Método de planificación familiar', gineco_observaciones: 'Observaciones gineco-obstétricas',
  lab_empresa_nombre: 'Nombre de la empresa', lab_puesto: 'Puesto', lab_departamento: 'Departamento', lab_contacto: 'Contacto de Recursos Humanos', lab_contacto_cargo: 'Cargo del contacto', lab_correo: 'Correo de Recursos Humanos',
  lab_telefono: 'Teléfono de la empresa', aut_destinatario: 'Destinatario autorizado', aut_correo: 'Correo autorizado', aut_estudios: 'Autoriza enviar los estudios', aut_aptitud: 'Autoriza enviar la aptitud', aut_no_autoriza: 'No autoriza el envío',
  firma_paciente: 'Nombre del paciente', firma_paciente_img: 'Firma del paciente', observaciones_medicas: 'Observaciones médicas', impresion_clinica: 'Impresión clínica', medico_firma_id: 'Médico que firma', empresa_id: 'Empresa', dias_vigencia: 'Vigencia (días)',
  est_tox_otro: 'Otra prueba toxicológica', est_img_otros: 'Otras imágenes', est_obs: 'Observaciones de los estudios',
};
const NOMBRES: Record<string, string> = {
  ...Object.fromEntries([...ANT_PERSONALES, ...ANT_FAMILIARES, ...ANT_HABITOS, ...ANT_EPI, ...VACUNAS_EVAL, ...EXAMEN_EVAL, ...estudiosGrupos().flatMap(([, , l]) => l)].map((x) => [x[0], x[1]])),
  ...Object.fromEntries(Object.entries(RANGOS_EVAL).map(([c, r]) => [c, r[0]])), ...FIJOS,
};
export function etiquetaCampo(c: string): string {
  if (NOMBRES[c]) return NOMBRES[c];
  const m = /^(.+)_(desc|resultado)$/.exec(c);
  if (m && NOMBRES[m[1]!]) return `${NOMBRES[m[1]!]} (${m[2] === 'desc' ? 'detalle' : 'resultado'})`;
  return c.replace(/_/g, ' ');
}
