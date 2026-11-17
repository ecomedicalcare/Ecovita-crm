import nodemailer from 'nodemailer';
import { ej } from '@/lib/pg';
import { env } from '@/lib/env';
import { cfgNum, cfgTexto } from '../../acceso/config';

/**
 * Canales de aviso de la Agenda, iguales al CRM: correo por el SMTP de Configuraciones (smtp_*), SMS por Twilio
 * (twilio_*, API REST) y WhatsApp por WATI (whatsapp_api_token + tenant en whatsapp_phone_number_id, plantilla
 * aprobada whatsapp_template_name o texto libre). Cada intento queda en sistema.notificaciones_log. Nunca lanzan:
 * devuelven { ok, error } para que la acción que los dispara no se rompa.
 */
export interface Resultado { ok: boolean; error?: string }
const tiempo = (ms: number) => AbortSignal.timeout(ms);

/** Registro del envío (notificaciones_log del CRM). */
export async function registrar(citaId: number | null, tipo: string, canal: string, extra: { telefono?: string; mensaje?: string; ok?: boolean; error?: string; id?: string | null } = {}) {
  try {
    await ej(`INSERT INTO sistema.notificaciones_log (cita_id, tipo, canal, telefono, mensaje_enviado, estado, wa_message_id, error_detalle, fecha_envio)
        VALUES (:c, :t, :k, :tel, :m, :e, :w, :err, now())`, {
      c: citaId, t: tipo, k: canal, tel: extra.telefono ?? null, m: extra.mensaje?.slice(0, 500) ?? null, e: extra.ok === false ? 'fallido' : 'enviado',
      w: extra.id ?? null, err: extra.error?.slice(0, 500) ?? null,
    });
  } catch (e) { console.error('[avisos] no se pudo registrar el envío', (e as Error).message); }
}

/** Correo HTML por el SMTP de la clínica. */
export interface Adjunto { filename: string; content: Buffer; contentType: string }
export async function correo(para: string, nombre: string, asunto: string, html: string, texto: string, adjuntos: Adjunto[] = []): Promise<Resultado> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return { ok: false, error: 'Correo no válido' };
  const e = env();
  try {
    const host = (await cfgTexto('smtp_host', e.MAIL_HOST)) || e.MAIL_HOST;
    const user = (await cfgTexto('smtp_username', e.MAIL_USERNAME)) || e.MAIL_USERNAME;
    if (!host || !user) return { ok: false, error: 'El correo (SMTP) no está configurado (Configuraciones › Correo)' };
    const cifrado = (await cfgTexto('smtp_encryption', e.MAIL_ENCRYPTION)) || e.MAIL_ENCRYPTION;
    const t = nodemailer.createTransport({
      host, port: await cfgNum('smtp_port', e.MAIL_PORT, 1, 65535), secure: cifrado === 'ssl', requireTLS: cifrado === 'tls', ignoreTLS: cifrado === 'none',
      auth: { user, pass: (await cfgTexto('smtp_password', e.MAIL_PASSWORD)) || e.MAIL_PASSWORD }, connectionTimeout: 12_000,
    });
    const from = (await cfgTexto('smtp_from_email', e.MAIL_FROM_EMAIL || user)) || user;
    const fromNombre = (await cfgTexto('smtp_from_name', e.MAIL_FROM_NAME || 'Ecomedicc')) || 'Ecomedicc';
    await t.sendMail({ from: { name: fromNombre, address: from }, to: { name: nombre, address: para }, subject: asunto, html, text: texto, attachments: adjuntos });
    return { ok: true };
  } catch (err) {
    console.error(`[avisos] correo "${asunto}":`, (err as Error).message);
    return { ok: false, error: 'No se pudo enviar el correo' };
  }
}

/** Teléfono a E.164: 10 dígitos de RD → +1… */
export function e164(tel: string): string {
  let t = tel.replace(/[^\d+]/g, '').trim();
  if (t && !t.startsWith('+')) t = t.length === 10 ? `+1${t}` : `+${t}`;
  return /^\+\d{10,15}$/.test(t) ? t : '';
}

/** SMS por Twilio. */
export async function sms(telefono: string, mensaje: string): Promise<Resultado> {
  const sid = await cfgTexto('twilio_account_sid'), token = await cfgTexto('twilio_auth_token'), from = await cfgTexto('twilio_from_number');
  if (!sid || !token || !from) return { ok: false, error: 'Twilio no está configurado (Configuración › Notificaciones)' };
  const to = e164(telefono);
  if (!to) return { ok: false, error: 'Número de teléfono no válido' };
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST', signal: tiempo(15_000),
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: from, To: to, Body: mensaje }),
    });
    if (r.ok) return { ok: true };
    const d = (await r.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: d.message ?? `Twilio respondió HTTP ${r.status}` };
  } catch (e) { return { ok: false, error: `Error de conexión con Twilio: ${(e as Error).message}` }; }
}

/** WhatsApp por WATI: plantilla aprobada (si hay nombre) o mensaje de sesión. Registra el intento. */
export async function whatsapp(citaId: number | null, telefono: string, vars: Record<string, string>, tipo = 'texto', libre?: string): Promise<Resultado> {
  const token = (await cfgTexto('whatsapp_api_token')).trim().replace(/^Bearer\s+/i, '');
  const tenant = ((await cfgTexto('whatsapp_phone_number_id')).match(/(\d{4,})/) ?? [])[1] ?? (await cfgTexto('whatsapp_phone_number_id')).trim();
  if (!token || !tenant) return { ok: false, error: 'WhatsApp no está configurado (Configuración › Notificaciones)' };
  const tel = e164(telefono);
  if (!tel) return { ok: false, error: 'Número de teléfono no válido' };
  // `libre`: mensaje de texto propio (resumen diario al administrador), sin plantilla
  const plantilla = libre ? '' : (await cfgTexto('whatsapp_template_name')).trim();
  const texto = libre ?? Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), await cfgTexto('whatsapp_template_message'));
  const base = `https://live-mt-server.wati.io/${encodeURIComponent(tenant)}/api/`;
  const url = plantilla ? `${base}v2/sendTemplateMessage?whatsappNumber=${tel.slice(1)}` : `${base}v1/sendSessionMessage/${tel.slice(1)}?messageText=${encodeURIComponent(texto)}`;
  let res: Resultado;
  let id: string | null = null;
  try {
    const r = await fetch(url, {
      method: 'POST', signal: tiempo(15_000), headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(plantilla ? { 'Content-Type': 'application/json' } : {}) },
      body: plantilla ? JSON.stringify({ template_name: plantilla, broadcast_name: `crm_${Date.now()}`, parameters: Object.entries(vars).map(([name, value]) => ({ name, value: value || '-' })) }) : undefined,
    });
    const d = (await r.json().catch(() => ({}))) as { result?: unknown; ok?: boolean; info?: string; message?: unknown; receivers?: { isValidWhatsAppNumber?: boolean; localMessageId?: string }[] };
    const ok = r.ok && d.result !== false && d.result !== 'failed' && d.ok !== false && d.receivers?.[0]?.isValidWhatsAppNumber !== false;
    id = d.receivers?.[0]?.localMessageId ?? null;
    res = ok ? { ok: true } : { ok: false, error: r.status === 401 || r.status === 403 ? `WATI rechazó el token (HTTP ${r.status})` : r.status === 404 ? 'WATI no encontró el recurso (revisa el Tenant ID)'
      : d.receivers?.[0]?.isValidWhatsAppNumber === false ? 'El número no tiene WhatsApp' : (d.info ?? `HTTP ${r.status}`) };
    if (!res.ok && !plantilla) res.error += ' (el texto libre solo llega si el paciente escribió en las últimas 24 h; usa una plantilla aprobada)';
  } catch (e) { res = { ok: false, error: `Error de conexión con WATI: ${(e as Error).message}` }; }
  await registrar(citaId, tipo, 'whatsapp', { telefono: tel, mensaje: texto, ok: res.ok, error: res.error, id });
  return res;
}
