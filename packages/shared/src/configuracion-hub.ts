import { SECCIONES_HUB, type AreaCfg } from './configuracion.js';
import { SECRETOS_PROV } from './comunicacion-proveedores.js';
import { CLAVES_IA } from './ia-proveedores.js';

/**
 * Communication Hub › Configuración (Notificaciones y Correo SMTP del CRM, docs/plan-configuracion.md). Las mismas claves
 * de configuracion_clinica que ya usan la Agenda y los envíos. Mejoras de Carlos (24-nov-2026): vista previa real de cada
 * mensaje, probar cada canal y más momentos del viaje del paciente (preparación, resultados, cumpleaños, encuesta).
 */
export const AREA_HUB: AreaCfg = {
  clave: 'hub', k: 'cfg_hub', titulo: 'Centro de comunicaciones', icono: 'message-circle', color: '#7c3aed', desc: 'Notificaciones al paciente, canales y correo SMTP',
  secciones: [...SECCIONES_HUB],
};

/** Claves secretas: nunca se envían a la pantalla ni quedan en la bitácora; vacío al guardar = se conserva la actual. */
export const CFG_SECRETOS = ['smtp_password', 'twilio_auth_token', 'whatsapp_api_token', 'brevo_api_key', 'jce_clave', 'avisos_vapid_privada', ...SECRETOS_PROV, ...CLAVES_IA] as const;
export const esSecreto = (k: string) => (CFG_SECRETOS as readonly string[]).includes(k);

/** Momentos del viaje del paciente: interruptor, plantilla de correo y lo que dice cada uno. Los 4 últimos son nuevos. */
export interface MomentoViaje { k: string; t: string; ico: string; d: string; asunto: string; cuerpo: string; nuevo?: boolean; vars: string[] }
const V = ['nombre', 'estudio', 'fecha', 'hora'];
export const MOMENTOS: MomentoViaje[] = [
  { k: 'send_confirmation', t: 'Cita confirmada', ico: 'circle-check', d: 'Al crear o confirmar la cita', asunto: 'confirm_email_subject', cuerpo: 'confirm_email_template', vars: [...V, 'preparacion'] },
  { k: 'send_preparacion', t: 'Preparación', ico: 'clipboard-list', d: 'El día antes: cómo prepararse para su estudio', asunto: 'preparacion_email_subject', cuerpo: 'preparacion_email_template', nuevo: true, vars: [...V, 'preparacion'] },
  { k: 'send_reminder', t: 'Recordatorio', ico: 'alarm-clock', d: 'Según el esquema de recordatorios', asunto: 'reminder_email_subject', cuerpo: 'reminder_email_template', vars: [...V, 'etiqueta'] },
  { k: 'send_cancellation', t: 'Cita cancelada', ico: 'circle-x', d: 'Cuando la cita se cancela', asunto: 'cancel_email_subject', cuerpo: 'cancel_email_template', vars: V },
  { k: 'send_noshow', t: 'No se presentó', ico: 'calendar-x', d: 'Invita con cortesía a reagendar', asunto: 'noshow_email_subject', cuerpo: 'noshow_email_template', vars: [...V, 'clinica', 'telefono'] },
  { k: 'send_thank_you', t: 'Gracias por su visita', ico: 'heart', d: 'Cuando la cita pasa a «Completada»', asunto: 'thank_you_email_subject', cuerpo: 'thank_you_email_template', vars: V },
  { k: 'send_resultados', t: 'Resultados listos', ico: 'file-check', d: 'Cuando el informe del estudio queda firmado', asunto: 'resultados_email_subject', cuerpo: 'resultados_email_template', nuevo: true, vars: ['nombre', 'estudio', 'fecha', 'enlace'] },
  { k: 'send_encuesta', t: 'Encuesta de satisfacción', ico: 'star', d: 'Horas después de completar la cita', asunto: 'encuesta_email_subject', cuerpo: 'encuesta_email_template', nuevo: true, vars: ['nombre', 'estudio', 'fecha', 'enlace'] },
  { k: 'send_cumpleanos', t: 'Cumpleaños', ico: 'cake', d: 'Un saludo el día de su cumpleaños', asunto: 'cumple_email_subject', cuerpo: 'cumple_email_template', nuevo: true, vars: ['nombre', 'clinica'] },
];

/** Texto que se usa si la plantilla queda vacía (el «de siempre», igual al de la Agenda). */
export const AVISO_DEF: Record<string, string> = {
  confirm_email_subject: '✅ Cita Confirmada — {clinica}', confirm_email_template: 'Hola {nombre},\n\nSu cita ha sido confirmada:\n\nEstudio: {estudio}\nFecha: {fecha}\nHora: {hora}\n\nLe esperamos.',
  preparacion_email_subject: '📋 Cómo prepararse para su {estudio} — {clinica}', preparacion_email_template: 'Hola {nombre},\n\nMañana {fecha} a las {hora} es su cita de {estudio}. Para que todo salga bien:\n\n{preparacion}\n\nSi tiene dudas, escríbanos.',
  reminder_email_subject: '⏰ {etiqueta} — {clinica}', reminder_email_template: 'Hola {nombre},\n\nLe recordamos su cita:\n\nEstudio: {estudio}\nFecha: {fecha}\nHora: {hora}',
  cancel_email_subject: '❌ Cita Cancelada — {clinica}', cancel_email_template: 'Hola {nombre},\n\nLamentamos informarle que su cita del {fecha} fue cancelada. Para reagendar, contáctenos.',
  noshow_email_subject: 'Sobre su cita del {fecha} — {clinica}', noshow_email_template: 'Reciba un cordial saludo.\n\nNotamos que no le fue posible asistir a su cita de {estudio}, programada para el {fecha} a las {hora}. Entendemos que pueden surgir imprevistos.\n\nPuede reagendar cuando usted lo desee, comunicándose con nosotros al {telefono}. Con mucho gusto le atenderemos.\n\nAtentamente,\n{clinica}',
  thank_you_email_subject: '¡Gracias por confiar en {clinica}!', thank_you_email_template: 'Hola {nombre},\n\nGracias por confiar en nosotros para su {estudio} el {fecha}. ¡Esperamos verle pronto!',
  resultados_email_subject: '📄 Sus resultados de {estudio} están listos', resultados_email_template: 'Hola {nombre},\n\nLos resultados de su {estudio} del {fecha} ya están listos. Puede verlos y descargarlos aquí:\n\n{enlace}\n\nGracias por elegirnos.',
  encuesta_email_subject: '⭐ ¿Cómo fue su visita a {clinica}?', encuesta_email_template: 'Hola {nombre},\n\n¿Nos ayuda con un minuto? Cuéntenos cómo fue su experiencia en su {estudio}:\n\n{enlace}\n\n¡Gracias!',
  cumple_email_subject: '🎂 ¡Feliz cumpleaños, {nombre}!', cumple_email_template: 'Hola {nombre},\n\nTodo el equipo de {clinica} le desea un muy feliz cumpleaños. ¡Que tenga un día maravilloso!',
};
/** Datos de ejemplo para las vistas previas. */
export const EJEMPLO_AVISO = { nombre: 'Ana Ejemplo', estudio: 'Sonografía abdominal', fecha: 'martes, 1 de diciembre de 2026', hora: '9:30 AM', etiqueta: 'Recordatorio (24 h antes)',
  preparacion: '• Ayuno de 8 horas.\n• Tomar 4 vasos de agua 1 hora antes y no orinar.\n• Traer estudios anteriores.', enlace: 'https://tu-clinica.com/r/AB12CD', telefono: '809-555-0101' };

/** hub-2 · Texto que se usa si la plantilla queda vacía (los de siempre del CRM: plantillas.ts de la Agenda, resumenDiario.ts). */
export const SMS_DEF: Record<'confirmada' | 'cancelada' | 'completada', [string, string]> = {
  confirmada: ['sms_confirm_template', 'Hola {nombre}, su cita en {clinica} para {estudio} el {fecha} a las {hora} ha sido CONFIRMADA.'],
  cancelada: ['sms_cancel_template', 'Hola {nombre}, lamentamos informarle que su cita del {fecha} fue CANCELADA. Para reagendar, contáctenos.'],
  completada: ['sms_complete_template', 'Hola {nombre}, gracias por su visita a {clinica} el {fecha}. ¡Esperamos verle pronto!'],
};
export const WA_DEF = 'Hola {nombre}, le recordamos su cita el {fecha} a las {hora} con {medico}. — {clinica}';
export const RESUMEN_DEF = {
  admin_digest_email_subject: '📋 Resumen del día — {cantidad} citas confirmadas',
  admin_digest_email_template: 'Buen día,\n\nHoy {fecha} tienes {cantidad} cita(s) confirmada(s):\n\n{lista}\n\nEcognia',
  admin_digest_texto_template: '📋 Hoy {fecha}: {cantidad} cita(s) confirmada(s)\n\n{lista}',
};
/** Ejemplo para la vista previa del resumen diario. */
export const EJEMPLO_RESUMEN = { fecha: '01/12/2026', cantidad: '3', lista: '• 8:00 AM — Juan Pérez (Sonografía)\n• 9:00 AM — María Gómez (Doppler)\n• 10:30 AM — Ana Ejemplo (Mamografía)' };

/** Panel de envíos (notificaciones_log). */
export interface EnvioHub { id: number; fecha: string; canal: string; tipo: string; telefono: string; estado: string; mensaje: string; error: string; paciente: string; proveedor: string }
export interface EnviosHub { stats: { total: number; ok: number; fallidos: number }; filas: EnvioHub[]; empresas: { fecha: string; empresa: string; asunto: string; ok: boolean; destinatarios: string }[] }
/** Estado de la cuenta de Brevo (cuota diaria del plan gratis). */
export interface EstadoBrevo { aplica: boolean; conectado?: boolean; sin_key?: boolean; sin_plan?: boolean; error?: string; plan_tipo?: string; restantes?: number; total?: number | null; email_cuenta?: string }
