// Plantillas por defecto copiadas LITERALMENTE de assets/js/certificados-funciones.js (_getPlantilla, _cuerpoIncapacidadLaboral[EN]).
// §S§ y [N] = letra de género (a/o). Las de Configuraciones (certificado_plantillas) tienen prioridad si tienen más de 10 letras.
import type { TipoCert } from '@ecovita/shared';

export const PLANTILLA_ES: Record<TipoCert, string> = {
  escolar:
`se encuentra en condicion§S§s de reintegrarse a sus actividades escolares y académicas, sin restricciones médicas que limiten su pleno desarrollo en el entorno educativo.`,
  laboral:
`se encuentra imposibilitado/a de ejercer sus labores habituales desde el día [FECHA_INICIO] hasta el día [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO]. Se indica seguimiento médico y cumplimiento del tratamiento indicado durante este período.`,
  viaje:
`se encuentra apt§S§ para viajar en las condiciones actuales de salud, sin restricciones médicas ni condición de riesgo que impida su movilización nacional o internacional.`,
  aptitud_fisica:
`se encuentra orientad§S§ en las tres esferas del sensorio, y no cuenta con antecedentes mórbidos conocidos, ni enfermedad infecto-contagiosa, ni alérgicos, ni quirúrgicos que comprometan la salud del pueblo, todas sus vacunas al día, peso normal y tensión arterial dentro de los parámetros normales, por lo que puede realizar actividades físicas y/o académicas que desee para su desarrollo físico, emocional y profesional.`,
  buena_salud:
`se encuentra en buen estado de salud general al momento de la evaluación médica, sin hallazgos patológicos relevantes que comprometan su condición física ni mental, apt§S§ para desarrollar sus actividades cotidianas con normalidad.`,
  academico:
`se encuentra en condiciones de reintegrarse a sus actividades académicas universitarias y de formación profesional, sin restricciones médicas ni impedimentos físicos o mentales que limiten su pleno desarrollo educativo y profesional. Se encuentran todos sus signos vitales dentro de los parámetros normales.`,
  licencia: `Por su estado de salud se le indica licencia médica con reposo de [REPOSO_DIAS] días, desde el [FECHA_INICIO] hasta el [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO].`,
  asistencia: `Asistió a este centro el día [FECHA_INICIO], desde [HORA_LLEGADA] hasta [HORA_SALIDA], por motivo de [MOTIVO].`,
};
export const PLANTILLA_EN: Record<TipoCert, string> = {
  escolar:
`is in suitable condition to return to school and academic activities, with no medical restrictions limiting full development in the educational setting.`,
  laboral:
`is unable to perform their regular work duties from [FECHA_INICIO] to [FECHA_FIN], due to a diagnosis of [DIAGNÓSTICO]. Medical follow-up and compliance with the prescribed treatment are indicated during this period.`,
  viaje:
`is fit to travel under current health conditions, with no medical restrictions or risk condition preventing domestic or international travel.`,
  aptitud_fisica:
`is oriented in all three spheres of consciousness, with no known morbid history, no infectious disease, no allergies, no surgical history, vaccinations up to date, normal weight and blood pressure within normal parameters, and is therefore able to carry out any physical and/or academic activities for personal, emotional and professional development.`,
  buena_salud:
`is in good general health as of this medical evaluation, with no relevant pathological findings affecting physical or mental condition, and is fit to carry out daily activities normally.`,
  academico:
`is in suitable condition to return to university academic and professional training activities, with no medical restrictions or physical or mental impairments limiting full educational and professional development. All vital signs are within normal parameters.`,
  licencia: `Due to their state of health, medical leave with [REPOSO_DIAS] days of rest is indicated, from [FECHA_INICIO] to [FECHA_FIN], due to a diagnosis of [DIAGNÓSTICO].`,
  asistencia: `They attended this center on [FECHA_INICIO], from [HORA_LLEGADA] to [HORA_SALIDA], for [MOTIVO].`,
};
export const INCAPACIDAD_ES =
`Tras realizar la anamnesis, el examen físico general por sistemas y la evaluación de los estudios de laboratorio e imágenes diagnósticas correspondientes, se determina que se encuentra imposibilitad§S§ de ejercer sus labores habituales desde el día [FECHA_INICIO] hasta el día [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO].

En virtud de los hallazgos clínicos y paraclínicos descritos, se indica reposo médico, seguimiento y cumplimiento del tratamiento indicado durante este período.`;
export const INCAPACIDAD_EN =
`Following the anamnesis, general physical examination by systems, and review of the corresponding laboratory and imaging studies, it is determined that the patient is unable to perform their regular work duties from [FECHA_INICIO] to [FECHA_FIN], due to a diagnosis of [DIAGNÓSTICO].

Based on the clinical and paraclinical findings described, medical rest, follow-up, and compliance with the prescribed treatment are indicated during this period.`;
