import { ej } from '@/lib/pg';
import { env } from '@/lib/env';
import { WA_DEF } from '@ecovita/shared';
import { cfgTexto } from '../../acceso/config';
import { enviarCorreoPor } from '../../comunicacion/correo';
import { enrutar } from '../../comunicacion/enrutar';
import { enviarSmsPor } from '../../comunicacion/sms';
import { enviarWaPor } from '../../comunicacion/whatsapp';
import { nombreClinica } from './plantillas';

/**
 * Canales de aviso, iguales al CRM: correo por el SMTP de Configuraciones, SMS por Twilio y WhatsApp por WATI; desde
 * hub-3 cada canal tiene hasta 3 proveedores con cambio automático cuando uno agota su cuota (modulos/comunicacion). Cada intento queda en sistema.notificaciones_log. Nunca lanzan:
 * devuelven { ok, error } para que la acción que los dispara no se rompa.
 */
export interface Resultado { ok: boolean; error?: string; proveedor?: string }

/** Registro del envío (notificaciones_log del CRM). */
export async function registrar(citaId: number | null, tipo: string, canal: string, extra: { telefono?: string; mensaje?: string; ok?: boolean; error?: string; id?: string | null; proveedor?: string } = {}) {
  try {
    await ej(`INSERT INTO sistema.notificaciones_log (cita_id, tipo, canal, telefono, mensaje_enviado, estado, wa_message_id, error_detalle, fecha_envio, proveedor)
        VALUES (:c, :t, :k, :tel, :m, :e, :w, :err, now(), :pv)`, {
      c: citaId, t: tipo, k: canal, tel: extra.telefono ?? null, m: extra.mensaje?.slice(0, 500) ?? null, e: extra.ok === false ? 'fallido' : 'enviado',
      w: extra.id ?? null, err: extra.error?.slice(0, 500) ?? null, pv: extra.proveedor ?? null,
    });
  } catch (e) { console.error('[avisos] no se pudo registrar el envío', (e as Error).message); }
}

/** Correo HTML por el SMTP de la clínica; si se agota su cuota, por el correo 2 o 3 (hub-3). */
export interface Adjunto { filename: string; content: Buffer; contentType: string }
export async function correo(para: string, nombre: string, asunto: string, html: string, texto: string, adjuntos: Adjunto[] = []): Promise<Resultado> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return { ok: false, error: 'Correo no válido' };
  const e = env(), deNombre = (await cfgTexto('smtp_from_name', e.MAIL_FROM_NAME || 'Ecognia')) || 'Ecognia';
  const r = await enrutar('correo', (p) => enviarCorreoPor(p, { para, nombre, asunto, html, texto, deNombre, adjuntos }));
  if (!r.ok) console.error(`[avisos] correo "${asunto}":`, r.error);
  return r.ok ? { ok: true } : { ok: false, error: r.error?.includes('no está configurado') || r.cuota ? r.error : 'No se pudo enviar el correo' };
}

/** Teléfono a E.164: 10 dígitos de RD → +1… */
export function e164(tel: string): string {
  let t = tel.replace(/[^\d+]/g, '').trim();
  if (t && !t.startsWith('+')) t = t.length === 10 ? `+1${t}` : `+${t}`;
  return /^\+\d{10,15}$/.test(t) ? t : '';
}

/** SMS por el proveedor que toque (Twilio, Vonage o Infobip; cambio automático si uno se agota). */
export async function sms(telefono: string, mensaje: string): Promise<Resultado> {
  const to = e164(telefono);
  if (!to) return { ok: false, error: 'Número de teléfono no válido' };
  const r = await enrutar('sms', (p) => enviarSmsPor(p, to, mensaje));
  return r.ok ? { ok: true, proveedor: r.proveedor } : { ok: false, error: r.error, proveedor: r.proveedor };
}

/** WhatsApp por el proveedor que toque (Wati, Meta o Twilio; cambio automático si uno se agota). Registra el intento. */
/** `propio` (doc-5b): el texto de la plantilla publicada; si el proveedor usa una plantilla aprobada por Meta, sale esa. */
export async function whatsapp(citaId: number | null, telefono: string, vars: Record<string, string>, tipo = 'texto', libre?: string, propio?: string, pie = ''): Promise<Resultado> {
  const tel = e164(telefono);
  if (!tel) return { ok: false, error: 'Número de teléfono no válido' };
  // `libre`: mensaje de texto propio (resumen diario al administrador, documentos), sin plantilla
  // Vacía = el texto de siempre (WA_DEF), con el nombre de la clínica en {clinica}
  const base = libre ?? propio ?? Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), (await cfgTexto('whatsapp_template_message')) || WA_DEF)
    .replaceAll('{clinica}', await nombreClinica());
  const texto = pie ? `${base}\n\n${pie}` : base;
  const r = await enrutar('whatsapp', (p) => enviarWaPor(p, tel, { texto, vars, libre: libre !== undefined }));
  await registrar(citaId, tipo, 'whatsapp', { telefono: tel, mensaje: texto, ok: r.ok, error: r.error, id: r.id ?? null, proveedor: r.proveedor });
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
