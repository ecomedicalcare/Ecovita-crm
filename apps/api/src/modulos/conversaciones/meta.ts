import { env } from '@/lib/env';
import { aInstagram, aWhatsapp, type Saliente } from './formato';

/** eco-8b · Lo que se le pide a Meta. Nunca lanza: devuelve el error dicho para la clínica. */
const VERSION = 'v26.0';
export type Envio = { ok: true; id: string } | { ok: false; error: string };
export interface Cuenta { canal: 'whatsapp' | 'instagram'; cuenta: string; token: string }

type Fallo = { error?: { code?: number; message?: string } };
export function decirError(code: number, msg: string, estado: number): string {
  if (code === 190 || estado === 401) return 'Meta no acepta el token: venció o se cambió. Genera uno nuevo en Configuraciones.';
  if (code === 131047 || code === 10 || code === 2534022) return 'Pasaron más de 24 horas desde su último mensaje. Meta ya no deja escribirle por aquí.';
  if (code === 131042) return 'Meta necesita un método de pago en la cuenta de WhatsApp.';
  if ([4, 613, 80007, 130429, 131048, 131056].includes(code) || estado === 429) return 'Meta frenó los envíos por un momento. Vuelve a intentarlo en unos minutos.';
  if (code === 132001) return 'Meta no encuentra esa plantilla en ese idioma.';
  if (code === 132015 || code === 132016) return 'Meta pausó esa plantilla. Usa otra.';
  if (code === 131026) return 'Este número no puede recibir mensajes de WhatsApp.';
  return `Meta no lo envió: ${msg}`.slice(0, 300);
}
async function pedir<T>(url: string, token: string, init: RequestInit = {}): Promise<{ ok: true; d: T } | { ok: false; error: string }> {
  try {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    const d = (await r.json().catch(() => ({}))) as T & Fallo;
    return r.ok && !d.error ? { ok: true, d } : { ok: false, error: decirError(d.error?.code ?? 0, d.error?.message ?? `HTTP ${r.status}`, r.status) };
  } catch {
    return { ok: false, error: 'No se pudo conectar con Meta o tardó demasiado. Si era un mensaje, comprueba que no haya salido antes de repetirlo.' };
  }
}
const wa = (ruta: string) => `${env().META_GRAPH_URL}/${VERSION}/${ruta}`, ig = (ruta: string) => `${env().META_INSTAGRAM_URL}/${VERSION}/${ruta}`;

export async function enviarA(c: Cuenta, contacto: string, m: Saliente): Promise<Envio> {
  if (c.canal === 'whatsapp') {
    // Quien oculta su teléfono llega con un id de Meta, que va en `recipient`
    const para = /^\d+$/.test(contacto) ? { to: contacto } : { recipient: contacto };
    const r = await pedir<{ messages?: { id?: string }[] }>(wa(`${c.cuenta}/messages`), c.token, { method: 'POST', body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...para, ...aWhatsapp(m) }) });
    return r.ok ? { ok: true, id: r.d.messages?.[0]?.id ?? '' } : r;
  }
  const r = await pedir<{ message_id?: string }>(ig(`${c.cuenta}/messages`), c.token, { method: 'POST', body: JSON.stringify({ recipient: { id: contacto }, message: aInstagram(m) }) });
  return r.ok ? { ok: true, id: r.d.message_id ?? '' } : r;
}

/** Comprueba el número y el token; devuelve cómo se llama la cuenta para enseñarla. */
export async function probarWhatsapp(numero: string, token: string) {
  const r = await pedir<{ display_phone_number?: string; verified_name?: string }>(wa(`${encodeURIComponent(numero)}?fields=display_phone_number,verified_name`), token);
  return r.ok ? { ok: true as const, cuenta: numero, nombre: [r.d.verified_name, r.d.display_phone_number].filter(Boolean).join(' · ') } : r;
}
/** Comprueba el token, averigua la cuenta y le pide a Instagram que avise de los mensajes. */
export async function probarInstagram(token: string) {
  const r = await pedir<{ user_id?: string | number; username?: string }>(ig('me?fields=user_id,username'), token);
  if (!r.ok) return r;
  const cuenta = String(r.d.user_id ?? '');
  if (!cuenta) return { ok: false as const, error: 'Meta no dijo de qué cuenta es el token. Tiene que ser de una cuenta profesional.' };
  const s = await pedir<unknown>(ig(`${cuenta}/subscribed_apps?subscribed_fields=messages`), token, { method: 'POST' });
  return s.ok ? { ok: true as const, cuenta, nombre: r.d.username ? `@${r.d.username}` : '' } : s;
}
export interface PlantillaMeta { name?: string; language?: string; status?: string; category?: string; parameter_format?: string; components?: { type?: string; format?: string; text?: string; buttons?: { type?: string; url?: string }[] }[] }
/** Ronda 3 · Las plantillas de la cuenta de WhatsApp Business: pide el permiso whatsapp_business_management. */
export async function pedirPlantillas(token: string, negocio: string) {
  const r = await pedir<{ data?: PlantillaMeta[] }>(wa(`${encodeURIComponent(negocio)}/message_templates?fields=name,language,status,category,parameter_format,components&status=APPROVED&limit=200`), token);
  return r.ok ? { ok: true as const, d: r.d.data ?? [] } : r;
}
export async function nombreInstagram(token: string, persona: string): Promise<string> {
  const r = await pedir<{ name?: string; username?: string }>(ig(`${encodeURIComponent(persona)}?fields=name,username`), token);
  return r.ok ? (r.d.name || (r.d.username ? `@${r.d.username}` : '')).slice(0, 120) : '';
}
/** El token de Instagram dura 60 días; Meta lo cambia por otro sin que nadie entre. */
export async function renovarInstagram(token: string): Promise<string> {
  const r = await pedir<{ access_token?: string }>(`${env().META_INSTAGRAM_URL}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`, token);
  return r.ok ? (r.d.access_token ?? '') : '';
}
