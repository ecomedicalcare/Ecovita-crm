import { uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { cfgTexto } from './config';
import { enviarCorreoPor } from '../comunicacion/correo';
import { enrutar } from '../comunicacion/enrutar';
import { politica } from './politica';
import type { Peticion } from './registro';

/**
 * Correos de seguridad = seg_correo() / seg_avisar_usuario() de includes/auth_seguridad.php: misma plantilla HTML de la
 * clínica, mismo SMTP de Configuraciones › Correo (claves smtp_* de configuracion_clinica; respaldo MAIL_* del .env).
 * El texto se escapa siempre. Si el SMTP no está configurado o falla, se anota y devuelve false (nunca rompe la acción).
 */
const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const conSaltos = (s: string) => h(s).replace(/\r?\n/g, '<br>');

/** URL absoluta de Ecovita (seg_url): sale de APP_URL, nunca del encabezado Host. */
export const urlApp = (ruta: string) => `${env().APP_URL.replace(/\/$/, '')}/${ruta.replace(/^\//, '')}`;

export async function enviarCorreo(
  para: string,
  nombre: string,
  asunto: string,
  titulo: string,
  parrafos: string[],
  boton?: { texto: string; url: string },
  nota = '',
): Promise<boolean> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return false;
  const e = env();
  const clinica = (await cfgTexto('clinic_name', 'Ecomedicc')) || 'Ecomedicc';
  const color = '#0e7490';
  const cuerpo = parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${conSaltos(p)}</p>`).join('');
  const btn = boton?.url
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;"><tr><td style="border-radius:12px;background:${color};"><a href="${h(boton.url)}" style="display:inline-block;padding:13px 26px;font:600 15px Arial,sans-serif;color:#ffffff;text-decoration:none;border-radius:12px;">${h(boton.texto || 'Abrir')}</a></td></tr></table><p style="margin:0 0 14px;font-size:12px;line-height:1.5;color:#94a3b8;">Si el botón no funciona, copia este enlace en tu navegador:<br><span style="word-break:break-all;color:#64748b;">${h(boton.url)}</span></p>`
    : '';
  const html =
    '<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">' +
    `<tr><td style="padding:22px 28px;background:linear-gradient(135deg,#0e7490,#155e75);color:#ffffff;"><div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.85;">${h(clinica)} · CRM</div><div style="font-size:20px;font-weight:bold;margin-top:4px;">${h(titulo)}</div></td></tr>` +
    `<tr><td style="padding:26px 28px 10px;">${nombre ? `<p style="margin:0 0 14px;font-size:15px;color:#0f172a;">Hola, <strong>${h(nombre)}</strong>:</p>` : ''}${cuerpo}${btn}` +
    (nota ? `<p style="margin:8px 0 0;padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;color:#475569;">${conSaltos(nota)}</p>` : '') +
    `</td></tr><tr><td style="padding:18px 28px 24px;font-size:11px;line-height:1.5;color:#94a3b8;">Correo automático de seguridad de ${h(clinica)}. Nadie del centro te pedirá nunca tu contraseña ni tus códigos de verificación.</td></tr></table></td></tr></table></body></html>`;
  const texto = `${titulo}\n\n${nombre ? `Hola, ${nombre}:\n\n` : ''}${parrafos.join('\n\n')}${boton ? `\n\n${boton.texto || 'Abrir'}: ${boton.url}` : ''}${nota ? `\n\n${nota}` : ''}`;

  // hub-3: sale por el SMTP principal o, si se agotó su cuota, por el correo 2 o 3
  const fromNombre = (await cfgTexto('smtp_from_name', e.MAIL_FROM_NAME || clinica)) || clinica;
  const r = await enrutar('correo', (p) => enviarCorreoPor(p, { para, nombre, asunto, html, texto, deNombre: fromNombre }));
  if (!r.ok) console.error(`[seguridad] error enviando "${asunto}":`, r.error);
  return r.ok;
}

/** Aviso de seguridad al propio usuario, si la política lo permite (seg_avisar_usuario). */
export async function avisarUsuario(uid: number, asunto: string, titulo: string, parrafos: string[], p: Peticion) {
  try {
    if (!(await politica()).avisarCambios) return;
    const u = await uno<{ email: string; nombre: string }>('SELECT email, nombre FROM seguridad.usuarios WHERE id = :uid', { uid });
    if (!u) return;
    const fecha = new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date());
    await enviarCorreo(u.email, u.nombre ?? '', asunto, titulo, [
      ...parrafos,
      `Fecha: ${fecha} · Desde la red ${p.ip}.`,
      'Si no fuiste tú, cambia tu contraseña de inmediato y avisa al administrador del sistema.',
    ], { texto: 'Ir a mi perfil', url: urlApp('perfil#security') });
  } catch {
    /* el aviso nunca interrumpe la acción */
  }
}
