/**
 * Evaluación médica · formulario (includes/evaluacion-medica-campos.php + catálogos de evaluacion-medica.php).
 * Una sola lista de campos para la pantalla, el guardado y el PDF. Los nombres son las columnas de clinico.evaluaciones.
 */

/** Motivo de la solicitud: [clave, título, ícono, [opción, texto][]] en el orden de la pantalla y el PDF. */
export const MOTIVOS_EVAL: readonly [string, string, string, readonly [string, string][]][] = [
  ['laboral', 'Laboral y pre-empleo', 'briefcase', [['lab_preempleo', 'Pre-empleo (solicitud de nuevo empleo)'], ['lab_empleo_actual', 'Para el empleo actual'],
    ['lab_cambio_puesto', 'Cambio de puesto o departamento'], ['lab_cambio_empresa', 'Cambio de empresa o nueva contratación'], ['lab_periodica', 'Ocupacional periódica'],
    ['lab_reincorporacion', 'Reincorporación laboral'], ['lab_requerimiento', 'Requerimiento específico de la empresa']]],
  ['estudios', 'Estudios', 'graduation-cap', [['est_escolar', 'Escolar (inicial, primaria o secundaria)'], ['est_universidad', 'Universidad'],
    ['est_postgrado', 'Maestría, postgrado o especialidad'], ['est_tecnico', 'Curso técnico o vocacional'], ['est_extranjero', 'Estudios en el extranjero'], ['est_beca', 'Beca o intercambio']]],
  ['migracion', 'Migración y residencia', 'globe', [['mig_residencia', 'Residencia (primera solicitud)'], ['mig_renov_residencia', 'Renovación de residencia'],
    ['mig_renov_estadia', 'Renovación o prórroga de estadía'], ['mig_carnet_trabajo', 'Renovación de carnet de trabajo'], ['mig_visa_trabajo', 'Visa o permiso de trabajo'],
    ['mig_cambio_categoria', 'Cambio de categoría migratoria'], ['mig_naturalizacion', 'Naturalización']]],
  ['viaje', 'Viajes', 'plane', [['via_turismo', 'Turismo'], ['via_laboral', 'Trabajo o negocios'], ['via_visa', 'Solicitud de visa'], ['via_familiar', 'Visita familiar']]],
  ['salud', 'Salud y otros trámites', 'clipboard-check', [['sal_chequeo', 'Chequeo médico rutinario'], ['sal_licencia', 'Licencia de conducir'], ['sal_deporte', 'Deporte o gimnasio'],
    ['sal_seguro', 'Seguro de salud o de vida'], ['sal_armas', 'Porte o tenencia de armas']]],
  ['otro', 'Otro motivo', 'pencil-line', []],
];
export interface MotivoEval { cat: string[]; op: string[]; txt: Record<string, string> }

export const APTITUD_EVAL: readonly [string, string, 'ok' | 'warn' | 'info' | 'danger'][] = [
  ['apto', 'Apto para el puesto evaluado', 'ok'], ['apto_restricciones', 'Apto con restricciones o recomendaciones', 'warn'],
  ['pendiente', 'Pendiente de evaluación complementaria', 'info'], ['no_apto', 'No apto para el puesto evaluado, conforme a los criterios médicos aplicables', 'danger'],
];

/** Antecedente con «Sí / Niega»: [campo, texto, ejemplo]. */
type Ant = readonly [string, string, string];
export const ANT_PERSONALES: readonly Ant[] = [
  ['ant_hipertension', 'Hipertensión arterial', 'Especifique tipo, tratamiento actual...'], ['ant_diabetes', 'Diabetes mellitus', 'Tipo I / II, insulinodependiente...'],
  ['ant_cardiaca', 'Enfermedad cardíaca / Cardiopatías', 'Tipo de cardiopatía, cirugías cardíacas...'], ['ant_respiratoria', 'Enfermedad respiratoria (asma, EPOC)', 'Frecuencia de crisis, medicamentos...'],
  ['ant_renal', 'Enfermedad renal', 'IRC, trasplante, hemodiálisis...'], ['ant_hepatica', 'Enfermedad hepática', 'Hepatitis, cirrosis, tipo...'],
  ['ant_infecciosas', 'Enfermedades infecciosas previas', 'Tuberculosis, VIH, hepatitis B/C...'], ['ant_cirugias', 'Cirugías previas', 'Tipo de cirugía, año aproximado...'],
  ['ant_hospitalizaciones', 'Hospitalizaciones recientes', 'Motivo, tiempo hospitalizado...'], ['ant_alergias_med', 'Alergias medicamentosas', 'Medicamento(s) y reacción presentada...'],
];
export const ANT_FAMILIARES: readonly Ant[] = [
  ['antfam_hipertension', 'Hipertensión arterial', 'Parentesco (padre, madre, abuelo...)'], ['antfam_diabetes', 'Diabetes mellitus', 'Parentesco y tipo de diabetes...'],
  ['antfam_cardiaca', 'Enfermedad cardíaca', 'Parentesco, tipo de cardiopatía...'], ['antfam_cancer', 'Cáncer / Neoplasias', 'Tipo de cáncer, parentesco...'],
  ['antfam_renal', 'Enfermedad renal', 'Parentesco, IRC, trasplante...'], ['antfam_mental', 'Enfermedad mental', 'Esquizofrenia, bipolar, depresión mayor...'],
];
export const ANT_HABITOS: readonly Ant[] = [
  ['epi_tabaquismo', 'Tabaquismo', 'Cigarrillos/día, años fumador, ex-fumador...'], ['epi_alcoholismo', 'Consumo de alcohol', 'Frecuencia, tipo de bebida, años...'],
  ['epi_drogas', 'Uso de sustancias psicoactivas', 'Tipo de sustancia, frecuencia...'],
];
export const ANT_EPI: readonly Ant[] = [
  ['epi_exposicion_laboral', 'Exposición laboral a agentes nocivos', 'Tipo de exposición, tiempo, EPP usado...'],
  ['epi_contacto_infeccioso', 'Contacto reciente con enfermedades infecciosas', 'Enfermedad, tiempo de contacto...'],
  ['epi_viajes_endemicos', 'Viajes recientes a zonas endémicas', 'País/región, duración del viaje...'], ['epi_fiebre', 'Fiebre reciente', 'Días de duración, temperatura máxima...'],
  ['epi_tos', 'Tos persistente', 'Días de evolución, con/sin expectoración...'], ['epi_perdida_peso', 'Pérdida de peso inexplicada', 'Kg perdidos, tiempo aproximado...'],
];
export const VACUNAS_EVAL: readonly [string, string][] = [
  ['vac_triple_viral', 'Triple viral (Sarampión, Rubéola, Parotiditis)'], ['vac_hepatitis_b', 'Hepatitis B'], ['vac_tetanos', 'Tétanos / Difteria'],
  ['vac_covid19', 'COVID-19'], ['vac_fiebre_amarilla', 'Fiebre amarilla (si aplica)'],
];
export const ACTIVIDAD_FISICA: readonly [string, string, string, string][] = [
  ['adecuada', 'Adecuada', 'bike', '#059669'], ['insuficiente', 'Insuficiente', 'footprints', '#d97706'], ['sedentarismo', 'Sedentarismo', 'armchair', '#dc2626'], ['', 'Sin dato', 'circle-dashed', '#64748b'],
];

/** Examen físico: [campo, texto, ejemplo, hallazgo normal, ícono]. */
export const EXAMEN_EVAL: readonly [string, string, string, string, string][] = [
  ['ef_estado_general', 'Estado general', 'Ej: Paciente consciente, orientado, ABEG...', 'Paciente consciente, orientado en tiempo, espacio y persona. Buen estado general.', 'user-round'],
  ['ef_cabeza_cuello', 'Cabeza y cuello', 'Ej: Normocéfalo, cuello sin adenopatías...', 'Normocéfalo. Cuello cilíndrico, móvil, sin adenopatías ni masas palpables.', 'scan-face'],
  ['ef_respiratorio', 'Sistema respiratorio', 'Ej: Murmullo vesicular presente, sin ruidos patológicos...', 'Murmullo vesicular presente bilateralmente, sin ruidos agregados.', 'wind'],
  ['ef_cardiovascular', 'Sistema cardiovascular', 'Ej: Ruidos cardíacos rítmicos, sin soplos...', 'Ruidos cardíacos rítmicos, sin soplos audibles.', 'heart-pulse'],
  ['ef_abdomen', 'Abdomen', 'Ej: Blando, depresible, no doloroso...', 'Blando, depresible, no doloroso a la palpación, sin masas ni visceromegalias.', 'scan-line'],
  ['ef_musculoesqueletico', 'Sistema musculoesquelético', 'Ej: Movilidad articular conservada...', 'Extremidades simétricas, sin deformidades. Movilidad articular conservada y fuerza muscular normal.', 'bone'],
  ['ef_neurologico', 'Sistema neurológico', 'Ej: Sin déficit focal, reflejos normales...', 'Sin déficit neurológico focal. Reflejos osteotendinosos normales.', 'brain'],
  ['ef_otros', 'Otros hallazgos', 'Otros hallazgos relevantes...', 'Sin hallazgos adicionales relevantes.', 'clipboard-list'],
];

export const TOXICOLOGICAS: readonly [string, string][] = [
  ['est_tox_panel5', 'Prueba antidopaje: panel de cinco sustancias'], ['est_tox_thc', 'Marihuana (THC)'], ['est_tox_coc', 'Cocaína (COC)'],
  ['est_tox_amp', 'Anfetaminas (AMP)'], ['est_tox_opi', 'Opiáceos (OPI)'], ['est_tox_pcp', 'Fenciclidina (PCP)'],
];
/** Estudios por grupo A–D: [letra, título, [campo, texto, normal][], campo «Otros»]. C usa el texto «negativo» configurado. */
export function estudiosGrupos(negativo = 'Negativo'): [string, string, [string, string, string][], string | null][] {
  return [
    ['A', 'Laboratorio clínico', [
      ['est_hemograma', 'Hemograma completo', 'Hemograma completo dentro de parámetros normales. Hb normal, leucocitos y plaquetas en rangos normales.'],
      ['est_glicemia', 'Glicemia', 'Glicemia en ayunas dentro de límites normales (70–100 mg/dL).'],
      ['est_orina', 'Examen general de orina', 'Examen general de orina sin alteraciones. Densidad, pH, proteínas, glucosa y sedimento normales.'],
      ['est_urea', 'Urea', 'Urea sérica dentro de rango normal (7–20 mg/dL).'],
      ['est_creatinina', 'Creatinina', 'Creatinina sérica normal. Función renal conservada.'],
      ['est_tgo', 'TGO (AST)', 'TGO (AST) dentro de límites normales (10–40 U/L).'],
      ['est_tgp', 'TGP (ALT)', 'TGP (ALT) dentro de límites normales (7–56 U/L).'],
      ['est_lipidico', 'Perfil lipídico', 'Perfil lipídico completo dentro de parámetros normales. Colesterol total, LDL, HDL y triglicéridos en rangos aceptables.'],
      ['est_tiroideo', 'Perfil tiroideo', 'TSH, T3 y T4 dentro de valores normales. Sin evidencia de disfunción tiroidea.'],
      ['est_serologias', 'Serologías (VIH, VDRL, Hep B/C)', 'Serologías no reactivas. VIH no reactivo, VDRL no reactivo, antígeno de hepatitis B negativo, anticuerpos hepatitis C negativos.'],
      ['est_tipificacion', 'Tipificación sanguínea (ABO y Rh)', 'Tipificación sanguínea realizada correctamente. Ver resultado en hoja de laboratorio adjunta.'],
    ], 'est_otros'],
    ['B', 'Estudios de imágenes', [
      ['est_rx_torax', 'Radiografía de tórax', 'Radiografía de tórax PA sin hallazgos patológicos. Campos pulmonares limpios, silueta cardíaca normal, mediastino centrado.'],
      ['est_ecografia', 'Ecografía abdominal / pélvica', 'Ecografía sin hallazgos patológicos significativos. Parénquima hepático, renal y esplénico de características normales.'],
    ], 'est_img_otros'],
    ['C', 'Pruebas toxicológicas ocupacionales', TOXICOLOGICAS.map(([c, l]) => [c, l, negativo]), 'est_tox_otro'],
    ['D', 'Otros estudios', [['est_ecg', 'Electrocardiograma (ECG)', 'ECG en ritmo sinusal normal. FC entre 60–100 lpm. Sin alteraciones del segmento ST ni ondas de isquemia.']], null],
  ];
}

/** Las 20 secciones: [id, título, ícono] (orden del índice). Quirúrgicos y alergias, laborales y agudeza visual: 2a bis; audiometría y espirometría: 2b. */
export const SECCIONES_EVAL: readonly [string, string, string][] = [
  ['datos', 'Datos del paciente', 'id-card'], ['motivo', 'Motivo de la solicitud', 'target'], ['personales', 'Antecedentes personales', 'heart-pulse'],
  ['quirurgicos', 'Quirúrgicos y alergias', 'scissors'], ['gineco', 'Gineco-obstétricos', 'baby'], ['familiares', 'Antecedentes familiares', 'users'],
  ['medicamentos', 'Medicamentos actuales', 'pill'], ['habitos', 'Hábitos y actividad física', 'cigarette'], ['epi', 'Epidemiológicos', 'bug'],
  ['laborales', 'Antecedentes laborales', 'hard-hat'], ['vacunas', 'Vacunación', 'syringe'], ['signos', 'Signos vitales', 'activity'],
  ['antropo', 'Antropometría e IMC', 'scale'], ['examen', 'Examen físico', 'stethoscope'], ['vision', 'Agudeza visual', 'eye'], ['audio', 'Audiometría', 'ear'], ['espiro', 'Espirometría', 'wind'],
  ['estudios', 'Estudios complementarios', 'flask-conical'], ['diagnostico', 'Diagnósticos y post-evaluación', 'clipboard-check'], ['obs', 'Conclusión y declaración', 'pen-line'], ['cierre', 'Médico, empresa y vigencia', 'badge-check'],
];

/** Textos de siempre (Configuraciones › Evaluación médica los cambia), con {clinica}, {paciente} y {empresa}. */
export const TEXTOS_EVAL = {
  eval_texto_declaracion: 'Declaro que la información suministrada es veraz y completa según mi conocimiento. Confirmo que he tenido la oportunidad de informar mis antecedentes médicos, medicamentos actuales y alergias relevantes.',
  eval_texto_autorizacion: 'Yo, {paciente}, autorizo voluntariamente a {clinica} a remitir los resultados médicos específicamente identificados para esta evaluación al destinatario que se indica a continuación. Declaro que he sido informado(a) sobre la finalidad de esta autorización y que puedo solicitar aclaraciones antes de firmarla.',
  eval_texto_confidencial: 'La información contenida en este formulario es confidencial y debe manejarse conforme a las normas aplicables de privacidad y protección de datos. La entrega de resultados a terceros requiere una autorización válida o la existencia de otra base legal aplicable.',
} as const;
export const OBS_DEFECTO_EVAL = 'Paciente luce orientado en tiempo, espacio y persona, sin hallazgos patológicos evidentes al momento de la evaluación.';
