import type { Prov } from './proveedores';
import { RE_CUOTA, type Intento } from './sms';

/**
 * Envío de un WhatsApp por cada proveedor (hub-3): Wati (el de siempre, plantilla aprobada o texto de sesión), Meta
 * WhatsApp Cloud API (plantilla en español o texto) y Twilio WhatsApp. Detecta cuota agotada y número sin WhatsApp.
 */
export interface MensajeWa { texto: string; vars: Record<string, string>; libre: boolean }
const tiempo = () => AbortSignal.timeout(15_000);
const conexion = (p: Prov, e: unknown): Intento => ({ ok: false, error: `No se pudo conectar con ${p.nombre}: ${(e as Error).message}` });

async function wati(p: Prov, tel: string, m: MensajeWa): Promise<Intento> {
  const plantilla = m.libre ? '' : p.plantilla, base = `https://live-mt-server.wati.io/${encodeURIComponent(p.cuenta)}/api/`;
  const url = plantilla ? `${base}v2/sendTemplateMessage?whatsappNumber=${tel.slice(1)}` : `${base}v1/sendSessionMessage/${tel.slice(1)}?messageText=${encodeURIComponent(m.texto)}`;
  try {
    const r = await fetch(url, { method: 'POST', signal: tiempo(), headers: { Authorization: `Bearer ${p.clave}`, Accept: 'application/json', ...(plantilla ? { 'Content-Type': 'application/json' } : {}) },
      body: plantilla ? JSON.stringify({ template_name: plantilla, broadcast_name: `crm_${Date.now()}`, parameters: Object.entries(m.vars).map(([name, value]) => ({ name, value: value || '-' })) }) : undefined });
    const d = (await r.json().catch(() => ({}))) as { result?: unknown; ok?: boolean; info?: string; receivers?: { isValidWhatsAppNumber?: boolean; localMessageId?: string }[] };
    const sinWa = d.receivers?.[0]?.isValidWhatsAppNumber === false;
    if (r.ok && d.result !== false && d.result !== 'failed' && d.ok !== false && !sinWa) return { ok: true, id: d.receivers?.[0]?.localMessageId ?? null };
    let error = r.status === 401 || r.status === 403 ? `Wati rechazó el token (HTTP ${r.status})` : r.status === 404 ? 'Wati no encontró el recurso (revisa el Tenant ID)'
      : sinWa ? 'El número no tiene WhatsApp' : (d.info ?? `HTTP ${r.status}`);
    if (!plantilla && !sinWa) error += ' (el texto libre solo llega si el paciente escribió en las últimas 24 h; usa una plantilla aprobada)';
    return { ok: false, error: `${p.nombre}: ${error}`, cuota: r.status === 429 || RE_CUOTA.test(d.info ?? ''), destinoMalo: sinWa };
  } catch (e) { return conexion(p, e); }
}

async function meta(p: Prov, tel: string, m: MensajeWa): Promise<Intento> {
  const cuerpo = !m.libre && p.plantilla
    ? { type: 'template', template: { name: p.plantilla, language: { code: 'es' }, components: [{ type: 'body', parameters: Object.values(m.vars).map((v) => ({ type: 'text', text: v || '-' })) }] } }
    : { type: 'text', text: { body: m.texto } };
  try {
    const r = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(p.cuenta)}/messages`, { method: 'POST', signal: tiempo(),
      headers: { Authorization: `Bearer ${p.clave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: tel.slice(1), ...cuerpo }) });
    const d = (await r.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { code?: number; message?: string } };
    if (r.ok && d.messages?.[0]?.id) return { ok: true, id: d.messages[0].id };
    const code = d.error?.code ?? 0, msg = d.error?.message ?? `HTTP ${r.status}`;
    // 4/80007/130429/131048/131056 límites de envío · 131042 problema de pago · 131026 número sin WhatsApp
    return { ok: false, error: `${p.nombre}: ${msg}`, cuota: [4, 80007, 130429, 131048, 131056, 131042].includes(code) || r.status === 429 || RE_CUOTA.test(msg), destinoMalo: code === 131026 };
  } catch (e) { return conexion(p, e); }
}

async function twilioWa(p: Prov, tel: string, m: MensajeWa): Promise<Intento> {
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(p.cuenta)}/Messages.json`, { method: 'POST', signal: tiempo(),
      headers: { Authorization: `Basic ${Buffer.from(`${p.cuenta}:${p.clave}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: `whatsapp:${p.origen.startsWith('+') ? p.origen : `+${p.origen}`}`, To: `whatsapp:${tel}`, Body: m.texto }) });
    const d = (await r.json().catch(() => ({}))) as { message?: string; code?: number; sid?: string };
    if (r.ok) return { ok: true, id: d.sid ?? null };
    const msg = d.message ?? `HTTP ${r.status}`;
    return { ok: false, error: `${p.nombre}: ${msg}`, cuota: r.status === 429 || [20429, 21611, 20005, 30001, 63018].includes(d.code ?? 0) || RE_CUOTA.test(msg), destinoMalo: [21211, 63003].includes(d.code ?? 0) };
  } catch (e) { return conexion(p, e); }
}

export function enviarWaPor(p: Prov, tel: string, m: MensajeWa): Promise<Intento> {
  return p.tipo === 'meta' ? meta(p, tel, m) : p.tipo === 'twilio' ? twilioWa(p, tel, m) : wati(p, tel, m);
}
