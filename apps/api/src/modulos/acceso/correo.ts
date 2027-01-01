import { uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { cfgTexto } from './config';
import { enviarCorreoPor } from '../comunicacion/correo';
import { enrutar } from '../comunicacion/enrutar';
import { politica } from './politica';
import type { Peticion } from './registro';

/**
 * Correos de seguridad = seg_correo / seg_avisar_usuario de includes/auth_seguridad.php: plantilla de la plataforma Ecognia (no la
 * de la clínica), mismo SMTP de Configuraciones › Correo (claves smtp_* de configuracion_clinica; respaldo MAIL_* del .env).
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
  const clinica = (await cfgTexto('clinic_name', '')) || '';
  // Correo de la plataforma (docs/marca-ecognia.md §2 y §11, Carlos 1-ene-2027): marca Ecognia, nunca la de la clínica.
  // El logo va en PNG porque Gmail y Outlook no muestran SVG.
  const logo = urlApp('/marca/logo-ecognia-blanco.png');
  const acento = '#0F766E';
  const cuerpo = parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${conSaltos(p)}</p>`).join('');
  const btn = boton?.url
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;"><tr><td style="border-radius:12px;background:${acento};background-image:linear-gradient(135deg,#0D9488,#4F46E5);"><a href="${h(boton.url)}" style="display:inline-block;padding:13px 26px;font:600 15px Arial,sans-serif;color:#ffffff;text-decoration:none;border-radius:12px;">${h(boton.texto || 'Abrir')}</a></td></tr></table><p style="margin:0 0 14px;font-size:12px;line-height:1.5;color:#64748b;">Si el botón no funciona, copia este enlace en tu navegador:<br><span style="word-break:break-all;color:#64748b;">${h(boton.url)}</span></p>`
    : '';
  const html =
    '<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px;background:#F5F8FB;font-family:Arial,Helvetica,sans-serif;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;">' +
    `<tr><td style="padding:20px 28px;background:#0B1530;color:#ffffff;"><img src="${h(logo)}" alt="Ecognia" width="104" height="30" style="display:block;border:0;width:104px;height:30px;"><div style="font-size:20px;font-weight:bold;margin-top:14px;">${h(titulo)}</div></td></tr>` +
    '<tr><td style="height:4px;line-height:4px;font-size:0;background:#0D9488;background-image:linear-gradient(90deg,#0D9488,#4F46E5);">&nbsp;</td></tr>' +
    `<tr><td style="padding:26px 28px 10px;">${nombre ? `<p style="margin:0 0 14px;font-size:15px;color:#0F1D3A;">Hola, <strong>${h(nombre)}</strong>:</p>` : ''}${cuerpo}${btn}` +
    (nota ? `<p style="margin:8px 0 0;padding:12px 14px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:13px;color:#475569;">${conSaltos(nota)}</p>` : '') +
    `</td></tr><tr><td style="padding:16px 28px 22px;font-size:12px;line-height:1.55;color:#64748B;border-top:1px solid #E2E8F0;"><b style="color:#0F1D3A;">Ecognia</b> · Gestión médica integral${clinica ? ` · Centro: ${h(clinica)}` : ''}<br>Correo automático de seguridad. Nadie de Ecognia ni de tu centro te pedirá tu contraseña ni tus códigos.</td></tr></table></td></tr></table></body></html>`;
  const texto = `${titulo}\n\n${nombre ? `Hola, ${nombre}:\n\n` : ''}${parrafos.join('\n\n')}${boton ? `\n\n${boton.texto || 'Abrir'}: ${boton.url}` : ''}${nota ? `\n\n${nota}` : ''}`;

  // hub-3: sale por el SMTP principal o, si se agotó su cuota, por el correo 2 o 3
  const fromNombre = 'Ecognia'; // remitente de la plataforma en los correos de seguridad (marca-ecognia §2)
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
