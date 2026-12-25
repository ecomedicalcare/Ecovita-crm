// Textos por defecto de certificados-plantillas-admin.php ($defaults / $defaults_en), copiados literalmente.
import type { IdiomaCert, TipoCert } from '@ecovita/shared';

export const DEFAULTS_ADMIN: Record<IdiomaCert, Record<TipoCert, string>> = {
    "es": {
        "escolar": "se encuentra en condiciones de reintegrarse a sus actividades escolares y académicas, sin restricciones médicas que limiten su pleno desarrollo en el entorno educativo.",
        "academico": "se encuentra en condiciones de reintegrarse a sus actividades académicas universitarias y de formación profesional, sin restricciones médicas ni impedimentos físicos o mentales que limiten su pleno desarrollo educativo y profesional. Se encuentran todos sus signos vitales dentro de los parámetros normales.",
        "laboral": "se encuentra imposibilitado\/a de ejercer sus labores habituales desde el día [FECHA_INICIO] hasta el día [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO]. Se indica seguimiento médico y cumplimiento del tratamiento indicado durante este período.",
        "viaje": "se encuentra apto\/a para viajar en las condiciones actuales de salud, sin restricciones médicas ni condición de riesgo que impida su movilización nacional o internacional.",
        "aptitud_fisica": "se encuentra orientado\/a en las tres esferas del sensorio, y no cuenta con antecedentes mórbidos conocidos, ni enfermedad infecto-contagiosa, ni alérgicos, ni quirúrgicos que comprometan la salud del pueblo, todas sus vacunas al día, peso normal y tensión arterial dentro de los parámetros normales, por lo que puede realizar actividades físicas y\/o académicas que desee para su desarrollo físico, emocional y profesional.",
        "buena_salud": "se encuentra en buen estado de salud general al momento de la evaluación médica, sin hallazgos patológicos relevantes que comprometan su condición física ni mental, apta para desarrollar sus actividades cotidianas con normalidad.",
        "licencia": "Por su estado de salud se le indica licencia médica con reposo de [REPOSO_DIAS] días, desde el [FECHA_INICIO] hasta el [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO].",
        "asistencia": "Asistió a este centro el día [FECHA_INICIO], desde [HORA_LLEGADA] hasta [HORA_SALIDA], por motivo de [MOTIVO]."
    },
    "en": {
        "escolar": "is in suitable condition to return to school and academic activities, with no medical restrictions limiting full development in the educational setting.",
        "academico": "is in suitable condition to return to university academic and professional training activities, with no medical restrictions or physical or mental impairments limiting full educational and professional development. All vital signs are within normal parameters.",
        "laboral": "is unable to perform their regular work duties from [FECHA_INICIO] to [FECHA_FIN], due to a diagnosis of [DIAGNÓSTICO]. Medical follow-up and compliance with the prescribed treatment are indicated during this period.",
        "viaje": "is fit to travel under current health conditions, with no medical restrictions or risk condition preventing domestic or international travel.",
        "aptitud_fisica": "is oriented in all three spheres of consciousness, with no known morbid history, no infectious disease, no allergies, no surgical history, vaccinations up to date, normal weight and blood pressure within normal parameters, and is therefore able to carry out any physical and\/or academic activities for personal, emotional and professional development.",
        "buena_salud": "is in good general health as of this medical evaluation, with no relevant pathological findings affecting physical or mental condition, and is fit to carry out daily activities normally.",
        "licencia": "Due to their state of health, medical leave with [REPOSO_DIAS] days of rest is indicated, from [FECHA_INICIO] to [FECHA_FIN], due to a diagnosis of [DIAGNÓSTICO].",
        "asistencia": "They attended this center on [FECHA_INICIO], from [HORA_LLEGADA] to [HORA_SALIDA], for [MOTIVO]."
    }
};
