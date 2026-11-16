import { ej } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { cfgBool, cfgTexto, recargarConfig } from '../../acceso/config';
import { err, exigir, log, puede, type Quien } from '../comun';

/**
 * Plantillas e interruptores de los avisos (Configuración › Notificaciones del CRM, mismas claves de configuracion_clinica):
 * asunto y mensaje de cada correo, textos de SMS y de WhatsApp, y qué eventos avisan. Leer: puede_ver_citas. Guardar:
 * «Configurar el sistema». Variables: {nombre} {estudio} {fecha} {hora} {etiqueta} (correo), {medico} (WhatsApp).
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

export async function guardarAjustes(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema».');
  const t = (i.textos ?? {}) as Record<string, unknown>, e = (i.eventos ?? {}) as Record<string, unknown>;
  const cambios: string[] = [];
  const poner = (clave: string, valor: string, tipo: string) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES (:c, :v, :t, 'notificaciones', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { c: clave, v: valor, t: tipo, u: q.uid });
  for (const k of TEXTOS) {
    if (typeof t[k] !== 'string') continue;
    const v = (t[k] as string).replace(/\r\n/g, '\n').trim();
    const max = k.endsWith('subject') ? 200 : k.startsWith('sms_') ? 480 : 4000;
    if (v.length > max) throw err(`El texto «${k}» es demasiado largo (máximo ${max} caracteres).`);
    if (v !== (await cfgTexto(k))) { await poner(k, v, 'string'); cambios.push(k); }
  }
  for (const k of EVENTOS) if (typeof e[k] === 'boolean') { await poner(k, e[k] ? '1' : '0', 'bool'); cambios.push(k); }
  recargarConfig();
  await log(q, 'config_avisos', `Plantillas y eventos de avisos: ${cambios.length} cambios`, p);
  return { ok: true as const, msg: cambios.length ? 'Plantillas y avisos guardados.' : 'Sin cambios.' };
}
