import webpush from 'web-push';
import { env } from '@/lib/env';
import { ej, sel } from '@/lib/pg';
import { guardarSecreto, leerSecreto } from '@/lib/secretos';
import { cfgTexto, recargarConfig } from '../acceso/config';
import { err } from './comun';

/**
 * Notificación en el celular (av-2): Web Push con llaves VAPID propias, sin servicios de terceros de pago. Las llaves se
 * crean solas la primera vez y la privada se guarda cifrada en la configuración. Cada celular de una persona es una fila
 * de sistema.avisos_push; el texto del aviso no se guarda en ningún lado. En la pantalla bloqueada el aviso no lleva el
 * nombre del paciente (plan §4.4): el detalle se ve al abrirlo, con sesión.
 */
const PUB = 'avisos_vapid_publica', PRIV = 'avisos_vapid_privada';

async function guardarCfg(clave: string, valor: string) {
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, editable_ui, actualizado_en) VALUES (:k, :v, 'string', 'notificaciones', false, now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, editable_ui = false, actualizado_en = now()`, { k: clave, v: valor });
}

export async function llaves(): Promise<{ publica: string; privada: string }> {
  const publica = await cfgTexto(PUB, ''), privada = leerSecreto(await cfgTexto(PRIV, ''), PRIV);
  if (publica && privada) return { publica, privada };
  const k = webpush.generateVAPIDKeys();
  await guardarCfg(PUB, k.publicKey);
  await guardarCfg(PRIV, guardarSecreto(k.privateKey));
  recargarConfig();
  return { publica: k.publicKey, privada: k.privateKey };
}

export const clavePublica = async () => ({ clave: (await llaves()).publica });

/** Auditoría de seguridad (SSRF): solo los servicios push de los navegadores, por https y puerto normal. */
const SERVICIOS_PUSH = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export function servicioPush(endpoint: string): boolean {
  if (endpoint.length > 800) return false;
  try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && !u.username && SERVICIOS_PUSH.some((r) => r.test(u.hostname)); } catch { return false; }
}

const b64 = (s: unknown) => typeof s === 'string' && /^[A-Za-z0-9_-]{10,200}={0,2}$/.test(s);

export async function suscribir(uid: number, i: Record<string, unknown>, agente: string) {
  const endpoint = String(i.endpoint ?? ''), keys = (i.keys ?? {}) as Record<string, unknown>;
  if (!servicioPush(endpoint) || !b64(keys.p256dh) || !b64(keys.auth)) throw err('El navegador no entregó una suscripción válida.');
  // Un celular es de una sola persona: si otra cuenta lo usaba en ese mismo navegador (mismas claves), pasa a quien lo
  // activó ahora; con otras claves no se toca (auditoría de seguridad: nadie se queda con el celular de otro)
  await ej(`INSERT INTO sistema.avisos_push (usuario_id, endpoint, p256dh, auth, equipo) VALUES (:u, :e, :p, :a, :q)
    ON CONFLICT (endpoint) DO UPDATE SET usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth, equipo = excluded.equipo, creado_en = now()
    WHERE sistema.avisos_push.usuario_id = excluded.usuario_id OR (sistema.avisos_push.p256dh = excluded.p256dh AND sistema.avisos_push.auth = excluded.auth)`,
  { u: uid, e: endpoint, p: keys.p256dh, a: keys.auth, q: agente.slice(0, 200) });
  return { ok: true };
}

export async function quitar(uid: number, i: Record<string, unknown>) {
  const n = await ej('DELETE FROM sistema.avisos_push WHERE usuario_id = :u AND (:e = \'\' OR endpoint = :e)', { u: uid, e: String(i.endpoint ?? '') });
  return { ok: true, quitados: n };
}

export async function equiposDe(uid: number) {
  return sel<{ id: number; equipo: string; creado_en: string }>('SELECT id::int AS id, coalesce(equipo, \'\') AS equipo, creado_en::text AS creado_en FROM sistema.avisos_push WHERE usuario_id = :u ORDER BY creado_en DESC', { u: uid });
}

export interface Notificacion { titulo: string; cuerpo: string; url?: string | null; etiqueta?: string }

/** Manda a todos los celulares de la persona. ok si llego a al menos uno. Los que ya no existen se borran. */
export async function enviarPush(uid: number, n: Notificacion): Promise<{ ok: boolean; error?: string }> {
  const subs = await sel<{ id: number; endpoint: string; p256dh: string; auth: string }>('SELECT id::int AS id, endpoint, p256dh, auth FROM sistema.avisos_push WHERE usuario_id = :u', { u: uid });
  if (!subs.length) return { ok: false, error: 'No ha activado la notificación en ningún celular' };
  const k = await llaves();
  const sujeto = env().APP_URL.startsWith('https://') ? env().APP_URL : 'mailto:avisos@ecognia.app';
  const carga = JSON.stringify({ titulo: n.titulo.slice(0, 120), cuerpo: n.cuerpo.slice(0, 300), url: n.url ?? '/en-vivo', etiqueta: n.etiqueta ?? '' });
  let llego = false, ultimo = '';
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { vapidDetails: { subject: sujeto, publicKey: k.publica, privateKey: k.privada }, TTL: 4 * 3600, urgency: 'high' });
      llego = true;
      await ej('UPDATE sistema.avisos_push SET ultimo_ok = now() WHERE id = :id', { id: s.id });
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await ej('DELETE FROM sistema.avisos_push WHERE id = :id', { id: s.id });
      ultimo = st ? `El servicio de notificaciones respondió ${st}` : 'No se pudo contactar el servicio de notificaciones';
    }
  }
  return llego ? { ok: true } : { ok: false, error: ultimo };
}
