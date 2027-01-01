import { salir } from '@/lib/salida';
import type { Prov } from './proveedores';

/**
 * Envío de un SMS por cada proveedor (hub-3). Cada uno dice si falló por CUOTA (saldo, límite, demasiados envíos: se pasa
 * al siguiente proveedor y se avisa) o porque el número no sirve (no tiene caso probar con otro).
 */
export interface Intento { ok: boolean; error?: string; cuota?: boolean; destinoMalo?: boolean; id?: string | null }
export const RE_CUOTA = /quota|cuota|limit|l[ií]mite|exceed|insufficient|balance|saldo|credit|funds|too many|rate|throttl|429/i;
const tiempo = () => AbortSignal.timeout(15_000);
const conexion = (p: Prov, e: unknown): Intento => ({ ok: false, error: `No se pudo conectar con ${p.nombre}: ${(e as Error).message}` });

async function twilio(p: Prov, to: string, texto: string): Promise<Intento> {
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(p.cuenta)}/Messages.json`, { method: 'POST', signal: tiempo(),
      headers: { Authorization: `Basic ${Buffer.from(`${p.cuenta}:${p.clave}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: p.origen, To: to, Body: texto }) });
    const d = (await r.json().catch(() => ({}))) as { message?: string; code?: number; sid?: string };
    if (r.ok) return { ok: true, id: d.sid ?? null };
    const msg = d.message ?? `HTTP ${r.status}`;
    // 20429/429 demasiadas solicitudes · 21611 cola llena · 20005/30001 cuenta sin saldo o suspendida
    return { ok: false, error: `${p.nombre}: ${msg}`, cuota: r.status === 429 || [20429, 21611, 20005, 30001].includes(d.code ?? 0) || RE_CUOTA.test(msg),
      destinoMalo: [21211, 21614, 21408].includes(d.code ?? 0) };
  } catch (e) { return conexion(p, e); }
}

async function vonage(p: Prov, to: string, texto: string): Promise<Intento> {
  try {
    const r = await fetch('https://rest.nexmo.com/sms/json', { method: 'POST', signal: tiempo(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ api_key: p.cuenta, api_secret: p.clave, from: p.origen, to: to.slice(1), text: texto, type: 'unicode' }) });
    const d = (await r.json().catch(() => ({}))) as { messages?: { status?: string; 'error-text'?: string; 'message-id'?: string }[] };
    const m = d.messages?.[0];
    if (r.ok && m?.status === '0') return { ok: true, id: m['message-id'] ?? null };
    const msg = m?.['error-text'] ?? `HTTP ${r.status}`;
    // 1 throttled · 9 partner quota exceeded (sin saldo)
    return { ok: false, error: `${p.nombre}: ${msg}`, cuota: ['1', '9'].includes(m?.status ?? '') || RE_CUOTA.test(msg), destinoMalo: ['3', '6'].includes(m?.status ?? '') };
  } catch (e) { return conexion(p, e); }
}

async function infobip(p: Prov, to: string, texto: string): Promise<Intento> {
  try {
    const r = await salir(`https://${p.host}/sms/2/text/advanced`, { method: 'POST', signal: tiempo(),
      headers: { Authorization: `App ${p.clave}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ messages: [{ from: p.origen, destinations: [{ to: to.slice(1) }], text: texto }] }) }, { dominios: ['infobip.com'] });
    const d = (await r.json().catch(() => ({}))) as { messages?: { messageId?: string; status?: { groupName?: string; name?: string; description?: string } }[]; requestError?: { serviceException?: { text?: string } } };
    const st = d.messages?.[0]?.status;
    if (r.ok && st && st.groupName !== 'REJECTED') return { ok: true, id: d.messages?.[0]?.messageId ?? null };
    const msg = st?.description ?? d.requestError?.serviceException?.text ?? `HTTP ${r.status}`;
    return { ok: false, error: `${p.nombre}: ${msg}`, cuota: r.status === 429 || /CREDIT|BALANCE|LIMIT/i.test(st?.name ?? '') || RE_CUOTA.test(msg), destinoMalo: /DESTINATION|PREFIX/i.test(st?.name ?? '') };
  } catch (e) { return conexion(p, e); }
}

export function enviarSmsPor(p: Prov, to: string, texto: string): Promise<Intento> {
  return p.tipo === 'vonage' ? vonage(p, to, texto) : p.tipo === 'infobip' ? infobip(p, to, texto) : twilio(p, to, texto);
}
