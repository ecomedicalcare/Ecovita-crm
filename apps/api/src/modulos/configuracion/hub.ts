import nodemailer from 'nodemailer';
import { EJEMPLO_AVISO } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { env } from '@/lib/env';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { segLog, type Peticion } from '../acceso/registro';
import { sms, whatsapp } from '../agenda/avisos/canales';
import { cfgPuede, err, s, type Quien } from './comun';

/**
 * Communication Hub › Configuración: el pulso de los canales (qué está listo y cuánto se envió este mes) y «Probar cada
 * canal» (mejora de Carlos) con un diagnóstico claro si falla: credenciales, host o puerto, cifrado, número sin WhatsApp…
 */
const listo = async (...ks: string[]) => (await Promise.all(ks.map((k) => cfgTexto(k, '')))).every((v) => v.trim() !== '');

export async function extraHub(tab: string) {
  const smtp = await listo('smtp_host', 'smtp_username');
  if (tab === 'smtp') return { listo: smtp, admin: await cfgTexto('smtp_admin_email', '') };
  const mes = await sel<{ c: string; n: number; e: number }>(`SELECT lower(canal) AS c, count(*)::int AS n, count(*) FILTER (WHERE estado IN ('error', 'fallido', 'failed'))::int AS e
    FROM sistema.notificaciones_log WHERE deleted_at IS NULL AND fecha_envio >= date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo') GROUP BY 1`).catch(() => []);
  const de = (c: string) => mes.filter((x) => (x.c === 'correo' ? 'email' : x.c) === c).reduce((a, x) => ({ n: a.n + x.n, e: a.e + x.e }), { n: 0, e: 0 });
  return {
    listo: { email: smtp, whatsapp: await listo('whatsapp_api_token', 'whatsapp_phone_number_id'), sms: await listo('twilio_account_sid', 'twilio_auth_token', 'twilio_from_number') },
    mes: { email: de('email'), whatsapp: de('whatsapp'), sms: de('sms') },
    clinica: (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', 'Ecognia')), telefono: await cfgTexto('clinic_phone', ''),
    remitente: (await cfgTexto('smtp_from_name', '')) || (await cfgTexto('clinic_name', 'Ecognia')), correo: await cfgTexto('smtp_from_email', ''), admin: await cfgTexto('smtp_admin_email', ''),
    whatsappClinica: await cfgTexto('clinic_whatsapp', ''),
    // Resumen diario: si el interruptor general de la Agenda deja salir envíos y cómo fue el último envío automático
    automaticos: await cfgBool('ecognia_envios_automaticos', false), resumenUltimo: await cfgTexto('admin_digest_ultimo', ''),
  };
}

/** Diagnóstico de un error de SMTP en palabras. */
function porQue(e: { code?: string; responseCode?: number; message?: string }) {
  const m = s(e.message).toLowerCase();
  if (e.code === 'EAUTH' || e.responseCode === 535) return 'El servidor rechazó el usuario o la contraseña. Revísalos (en Brevo/Gmail suele ser una «clave SMTP» o «contraseña de aplicación», no la de entrar).';
  if (e.code === 'ETIMEDOUT' || e.code === 'ECONNREFUSED' || e.code === 'ECONNECTION') return 'No se pudo conectar con el host y el puerto. Revisa el host y prueba el puerto 587 (TLS) o 465 (SSL).';
  if (e.code === 'EDNS' || m.includes('getaddrinfo')) return 'Ese host no existe. Revisa que esté bien escrito (por ejemplo smtp-relay.brevo.com).';
  if (m.includes('ssl') || m.includes('tls') || m.includes('wrong version')) return 'El cifrado no coincide con el puerto: 587 va con TLS y 465 con SSL.';
  if (e.responseCode && e.responseCode >= 550) return `El servidor no aceptó el envío (${e.responseCode}). Revisa que el «Email remitente» esté autorizado en tu proveedor.`;
  return `No se pudo enviar: ${s(e.message).slice(0, 160)}`;
}

/** probar_canal: correo (al administrador o a quien se indique), WhatsApp o SMS (al número indicado). */
export async function probarCanal(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const canal = s(i.canal), para = s(i.para).trim();
  if (!cfgPuede(q, 'notificaciones') && !cfgPuede(q, 'smtp')) throw err('No tienes permiso para configurar las notificaciones.', 403, 'sin_permiso');
  const clinica = (await cfgTexto('clinic_nombre_com', '')) || 'Ecognia';
  let r: { ok: boolean; error?: string; detalle?: string };
  if (canal === 'email') {
    const e = env(), host = (await cfgTexto('smtp_host', e.MAIL_HOST)) || e.MAIL_HOST, user = (await cfgTexto('smtp_username', e.MAIL_USERNAME)) || e.MAIL_USERNAME;
    const dest = para || (await cfgTexto('smtp_admin_email', ''));
    if (!host || !user) throw err('Primero guarda el host y el usuario SMTP.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dest)) throw err('Indica un correo válido (o guarda el «Email administrador»).');
    const cif = (await cfgTexto('smtp_encryption', e.MAIL_ENCRYPTION)) || 'tls', puerto = await cfgNum('smtp_port', e.MAIL_PORT, 1, 65535);
    const t = nodemailer.createTransport({ host, port: puerto, secure: cif === 'ssl', requireTLS: cif === 'tls', ignoreTLS: cif === 'none',
      auth: { user, pass: (await cfgTexto('smtp_password', e.MAIL_PASSWORD)) || e.MAIL_PASSWORD }, connectionTimeout: 12_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
    try {
      await t.verify();
      const from = (await cfgTexto('smtp_from_email', user)) || user, nombre = (await cfgTexto('smtp_from_name', clinica)) || clinica;
      await t.sendMail({ from: { name: nombre, address: from }, to: dest, subject: `✅ Prueba de correo — ${clinica}`,
        text: `Si recibes este correo, el envío de ${clinica} funciona.\n\nServidor: ${host}:${puerto} (${cif.toUpperCase()})\nRemitente: ${nombre} <${from}>`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border-radius:12px;background:#f8fafc"><h2 style="color:#059669;margin:0 0 8px">✅ El correo funciona</h2><p>Si recibes este mensaje, los avisos de <b>${clinica}</b> pueden salir.</p><p style="color:#64748b;font-size:13px">Servidor: ${host}:${puerto} (${cif.toUpperCase()})<br>Remitente: ${nombre} &lt;${from}&gt;</p></div>` });
      r = { ok: true, detalle: `Enviado a ${dest}. Revisa también la carpeta de spam.` };
    } catch (x) { r = { ok: false, error: porQue(x as never) }; }
  } else if (canal === 'sms' || canal === 'whatsapp') {
    if (!para) throw err('Escribe el número al que se enviará la prueba.');
    const res = canal === 'sms' ? await sms(para, `Prueba de SMS de ${clinica}: si lo recibe, los avisos por SMS funcionan.`)
      : await whatsapp(null, para, { nombre: EJEMPLO_AVISO.nombre, fecha: '01/12/2026', hora: '09:30', medico: 'Dr. Ejemplo', estudio: EJEMPLO_AVISO.estudio }, 'prueba');
    r = res.ok ? { ok: true, detalle: `Enviado a ${para}.` } : { ok: false, error: res.error };
  } else throw err('Canal no reconocido.');
  await segLog('probar_canal', `Prueba de ${canal}: ${r.ok ? 'enviada' : `falló (${r.error})`}`, q.uid, p);
  return r;
}
