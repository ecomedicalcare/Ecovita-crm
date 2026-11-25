import nodemailer from 'nodemailer';
import type { Prov } from './proveedores';
import { RE_CUOTA, type Intento } from './sms';

/**
 * Envío de un correo por un servidor SMTP (hub-3): el principal de Configuraciones o el correo 2 / 3. Un rechazo por cuota
 * (límite diario, demasiados envíos, cuenta sin créditos) se pasa al siguiente; un error de credenciales o conexión también
 * se intenta con el siguiente, pero sin marcar el proveedor como agotado.
 */
export interface Mail { para: string; nombre: string; asunto: string; html: string; texto: string; deNombre: string; adjuntos?: { filename: string; content: Buffer; contentType: string }[] }

export async function enviarCorreoPor(p: Prov, m: Mail): Promise<Intento> {
  const t = nodemailer.createTransport({ host: p.host, port: p.puerto || 587, secure: p.cifrado === 'ssl', requireTLS: p.cifrado === 'tls', ignoreTLS: p.cifrado === 'none',
    auth: { user: p.cuenta, pass: p.clave }, connectionTimeout: 12_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  try {
    const r = await t.sendMail({ from: { name: m.deNombre, address: p.origen || p.cuenta }, to: { name: m.nombre, address: m.para }, subject: m.asunto, html: m.html, text: m.texto, attachments: m.adjuntos ?? [] });
    return { ok: true, id: r.messageId ?? null };
  } catch (e) {
    const x = e as { code?: string; responseCode?: number; message?: string }, msg = String(x.message ?? '');
    const cuota = (x.responseCode !== undefined && [421, 450, 451, 452, 454, 550, 554].includes(x.responseCode) && RE_CUOTA.test(msg)) || /daily|sending limit|quota/i.test(msg);
    const destinoMalo = x.responseCode === 550 && /user unknown|no such user|does not exist|mailbox unavailable|recipient/i.test(msg) && !cuota;
    return { ok: false, error: `${p.nombre}: ${x.code === 'EAUTH' ? 'usuario o contraseña rechazados' : msg.slice(0, 200)}`, cuota, destinoMalo };
  }
}
