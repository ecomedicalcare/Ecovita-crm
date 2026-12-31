/**
 * Communication Hub · hub-3 (pedido de Carlos, 24-nov-2026): hasta 3 proveedores por canal, en el orden elegido, con
 * cambio automático al siguiente cuando uno agota su cuota (límite propio o porque el proveedor lo avisa) y aviso en la
 * campanita. La ranura 1 es la de siempre (twilio_*, whatsapp_*, smtp_*); las ranuras 2 y 3 usan claves <canal><n>_*.
 */
export type CanalProv = 'sms' | 'whatsapp' | 'correo';
export type CampoProv = 'cuenta' | 'clave' | 'origen' | 'host' | 'puerto' | 'cifrado' | 'plantilla';
export interface TipoProv { k: string; t: string; d: string; campos: Partial<Record<CampoProv, [string, string]>> }

/** Proveedores que se pueden elegir en cada canal y qué pide cada uno (etiqueta y ejemplo). */
export const TIPOS_PROV: Record<CanalProv, TipoProv[]> = {
  sms: [
    { k: 'twilio', t: 'Twilio', d: 'SMS a todo el mundo por la API de Twilio', campos: { cuenta: ['Account SID', 'ACxxxxxxxx…'], clave: ['Auth Token', ''], origen: ['Número de origen', '+18095551234'] } },
    { k: 'vonage', t: 'Vonage (Nexmo)', d: 'SMS por la API de Vonage', campos: { cuenta: ['API Key', 'a1b2c3d4'], clave: ['API Secret', ''], origen: ['Remitente', 'MICLINICA o +1809…'] } },
    { k: 'infobip', t: 'Infobip', d: 'SMS por la API de Infobip', campos: { host: ['Base URL', 'xxxxx.api.infobip.com'], clave: ['API Key', ''], origen: ['Remitente', 'MICLINICA'] } },
  ],
  whatsapp: [
    { k: 'wati', t: 'Wati', d: 'WhatsApp Business por Wati', campos: { cuenta: ['Tenant ID', '1234567890'], clave: ['Bearer Token', ''], plantilla: ['Plantilla aprobada', 'recordatorio_cita'] } },
    { k: 'meta', t: 'Meta (WhatsApp Cloud API)', d: 'La API oficial de WhatsApp, directo con Meta', campos: { cuenta: ['Phone Number ID', '1098765432'], clave: ['Access Token', ''], plantilla: ['Plantilla aprobada (idioma es)', 'recordatorio_cita'] } },
    { k: 'twilio', t: 'Twilio WhatsApp', d: 'WhatsApp por la API de Twilio', campos: { cuenta: ['Account SID', 'ACxxxxxxxx…'], clave: ['Auth Token', ''], origen: ['Número de WhatsApp', '+18095551234'] } },
  ],
  correo: [
    { k: 'smtp', t: 'Servidor SMTP', d: 'Cualquier proveedor de correo por SMTP (Brevo, Gmail, Outlook, SendGrid, Mailgun, Mailjet, Resend, Amazon SES…)',
      campos: { host: ['Host SMTP', 'smtp-relay.brevo.com'], puerto: ['Puerto', '587'], cifrado: ['Cifrado', 'tls'], cuenta: ['Usuario', ''], clave: ['Contraseña', ''], origen: ['Email remitente', 'avisos@clinica.com'] } },
  ],
};

/** Atajos de servidores SMTP conocidos (correo 2 y 3). */
export const PRESETS_SMTP: [string, string, number, string][] = [['Brevo', 'smtp-relay.brevo.com', 587, 'tls'], ['Gmail / Workspace', 'smtp.gmail.com', 587, 'tls'],
  ['Outlook / 365', 'smtp.office365.com', 587, 'tls'], ['Zoho', 'smtp.zoho.com', 465, 'ssl'], ['SendGrid', 'smtp.sendgrid.net', 587, 'tls'],
  ['Mailgun', 'smtp.mailgun.org', 587, 'tls'], ['Mailjet', 'in-v3.mailjet.com', 587, 'tls'], ['Resend', 'smtp.resend.com', 587, 'tls'],
  ['Amazon SES', 'email-smtp.us-east-1.amazonaws.com', 587, 'tls']];

/** Prefijo de claves de cada canal (ranuras 2 y 3) y el nombre que se muestra. */
export const PREF_PROV: Record<CanalProv, string> = { sms: 'sms', whatsapp: 'wa', correo: 'correo' };
export const NOMBRE_CANAL: Record<CanalProv, string> = { sms: 'SMS', whatsapp: 'WhatsApp', correo: 'Correo' };
export const k2 = (c: CanalProv, n: number, campo: string) => `${PREF_PROV[c]}${n}_${campo}`;

/** Claves secretas de las ranuras 2 y 3 (nunca salen a la pantalla ni a la bitácora). */
export const SECRETOS_PROV = (['sms', 'whatsapp', 'correo'] as CanalProv[]).flatMap((c) => [2, 3].map((n) => k2(c, n, 'clave')));

/** Estado de cada ranura que ve la pantalla (sin secretos). */
export interface EstadoProv { slot: number; tipo: string; nombre: string; listo: boolean; activo: boolean; usoHoy: number; usoMes: number; limite: number; periodo: 'dia' | 'mes';
  agotado: { id: number; motivo: string; desde: string; hasta: string } | null }
export interface EstadoCanal { canal: CanalProv; respaldo: boolean; orden: number[]; proveedores: EstadoProv[] }
/** Aviso de cuota agotada (campanita y mensaje). */
export interface AvisoCuota { id: number; canal: CanalProv; proveedor: string; motivo: string; siguiente: string | null; desde: string; hasta: string }
