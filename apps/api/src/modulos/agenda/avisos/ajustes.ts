import { cfgBool, cfgTexto } from '../../acceso/config';

/**
 * Plantillas e interruptores de los avisos (mismas claves de configuracion_clinica). Solo lectura aquí: se editan en
 * Communication Hub › Notificaciones (Configuraciones), con antes/después en la bitácora. Variables: {nombre} {estudio} {fecha} {hora} {etiqueta} (correo), {medico} (WhatsApp).
 */
export const TEXTOS = [
  'confirm_email_subject', 'confirm_email_template', 'reminder_email_subject', 'reminder_email_template', 'cancel_email_subject', 'cancel_email_template',
  'thank_you_email_subject', 'thank_you_email_template', 'noshow_email_subject', 'noshow_email_template',
  'sms_confirm_template', 'sms_cancel_template', 'sms_complete_template', 'whatsapp_template_message',
] as const;
export const EVENTOS = ['send_confirmation', 'send_cancellation', 'send_thank_you', 'send_noshow', 'send_sms', 'reminder_only_confirmed', 'notify_admin_reminder_email'] as const;
const POR_DEFECTO: Record<(typeof EVENTOS)[number], boolean> = {
  send_confirmation: true, send_cancellation: true, send_thank_you: false, send_noshow: true, send_sms: false, reminder_only_confirmed: false, notify_admin_reminder_email: false,
};

export async function leerAjustes() {
  const textos: Record<string, string> = {};
  for (const k of TEXTOS) textos[k] = await cfgTexto(k);
  const eventos: Record<string, boolean> = {};
  for (const k of EVENTOS) eventos[k] = await cfgBool(k, POR_DEFECTO[k]);
  return { textos, eventos };
}
