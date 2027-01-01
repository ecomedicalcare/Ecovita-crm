import type { CampoProv, CanalProv } from '@ecovita/shared';

/** Textos de ayuda de las credenciales (viven aquí y no en shared para no sumar peso a la carga inicial). */

const TWILIO = 'En la consola de Twilio, página de inicio, recuadro «Account Info».';

/**
 * Qué es «Usuario» y «Contraseña» en cada servidor SMTP conocido (pedido de Carlos, 31-dic-2026: en Mailjet nadie sabe
 * que el usuario es la API Key y la contraseña la Secret Key). Va entre paréntesis en la etiqueta, con dónde se consigue.
 */
interface ClavesSmtp { usuario: string; clave: string; donde: string; ej?: string }
const CLAVES_SMTP: Record<string, ClavesSmtp> = {
  'smtp-relay.brevo.com': { usuario: 'login SMTP', clave: 'clave SMTP', donde: 'En Brevo: Settings › SMTP y API › pestaña SMTP. No es tu correo ni la contraseña de entrar a Brevo.', ej: 'xxxxxx@smtp-brevo.com' },
  'smtp.gmail.com': { usuario: 'tu correo de Gmail', clave: 'contraseña de aplicación', donde: 'En tu cuenta de Google: Seguridad › Verificación en dos pasos › Contraseñas de aplicaciones.', ej: 'nombre@gmail.com' },
  'smtp.office365.com': { usuario: 'tu correo de Outlook', clave: 'contraseña de aplicación', donde: 'Con verificación en dos pasos, créala en account.microsoft.com › Seguridad; sin ella, tu contraseña normal.', ej: 'nombre@outlook.com' },
  'smtp.zoho.com': { usuario: 'tu correo de Zoho', clave: 'contraseña de aplicación', donde: 'En Zoho: Mi cuenta › Seguridad › Contraseñas específicas de aplicaciones.', ej: 'nombre@zoho.com' },
  'smtp.sendgrid.net': { usuario: 'escribe apikey', clave: 'API Key', donde: 'En SendGrid: Settings › API Keys. El usuario es siempre la palabra apikey.', ej: 'apikey' },
  'smtp.mailgun.org': { usuario: 'login SMTP', clave: 'contraseña SMTP', donde: 'En Mailgun: Sending › Domain settings › SMTP credentials.', ej: 'postmaster@tudominio.com' },
  'in-v3.mailjet.com': { usuario: 'API Key', clave: 'Secret Key', donde: 'En Mailjet: Account settings › REST API › API Key Management.' },
  'smtp.resend.com': { usuario: 'escribe resend', clave: 'API Key', donde: 'En Resend: API Keys › Create API Key. El usuario es siempre la palabra resend.', ej: 'resend' },
};
const SES: ClavesSmtp = { usuario: 'SMTP username', clave: 'SMTP password', donde: 'En Amazon SES: SMTP settings › Create SMTP credentials. No son las claves de acceso de AWS.' };
/** Lo que pide el servidor SMTP de ese host, o nada si no es uno conocido. */
export const clavesSmtp = (host?: string | null): ClavesSmtp | undefined => {
  const h = String(host ?? '').trim().toLowerCase();
  return CLAVES_SMTP[h] ?? (h.startsWith('email-smtp.') && h.endsWith('.amazonaws.com') ? SES : undefined);
};

/** Dónde se consigue cada credencial de los proveedores de SMS y WhatsApp (ranuras 2 y 3), por canal, tipo y campo. */
const DONDE: Partial<Record<`${CanalProv}.${string}.${CampoProv}`, string>> = {
  'sms.twilio.cuenta': TWILIO, 'sms.twilio.clave': TWILIO, 'sms.twilio.origen': 'Un número comprado o verificado en tu cuenta Twilio.',
  'sms.vonage.cuenta': 'En el panel de Vonage (API Dashboard), arriba, junto a la API Secret.',
  'sms.vonage.clave': 'En el panel de Vonage (API Dashboard), arriba, junto a la API Key.',
  'sms.infobip.host': 'En el portal de Infobip, en la página de inicio o en Developers › API Keys.',
  'sms.infobip.clave': 'En el portal de Infobip: Developers › API Keys › Create API key.',
  'whatsapp.wati.cuenta': 'En Wati › API Docs: el número de la URL del endpoint, solo dígitos.',
  'whatsapp.wati.clave': 'En Wati › API Docs. Pégalo sin la palabra «Bearer».',
  'whatsapp.meta.cuenta': 'En Meta for Developers › tu app › WhatsApp › API Setup. No es el número de teléfono.',
  'whatsapp.meta.clave': 'En Meta Business › Usuarios del sistema › Generar token (el permanente, no el temporal de 24 h).',
  'whatsapp.twilio.cuenta': TWILIO, 'whatsapp.twilio.clave': TWILIO,
};
export const dondeSeConsigue = (canal: CanalProv, tipo: string, campo: CampoProv) => DONDE[`${canal}.${tipo}.${campo}`];
export { TWILIO };
