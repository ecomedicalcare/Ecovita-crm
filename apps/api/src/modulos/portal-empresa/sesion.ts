import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, uno } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import { registrarLog } from '../perfil/registro';
import type { Peticion } from '../acceso/registro';

/**
 * Sesión del portal de la empresa (empresas-7, decisión de Carlos del 9-dic-2026): sin contraseña. RR. HH. escribe su
 * correo, recibe un enlace de un solo uso (15 minutos) y al abrirlo queda una sesión de 12 horas en una cookie httpOnly
 * propia del portal (ruta /api/portal-empresa), aparte de la del CRM: una cuenta del portal nunca tiene permisos del CRM.
 * En la base solo se guarda el hash de cada token.
 */
export const COOKIE_PORTAL = 'eco_portal';
const RUTA = '/api/portal-empresa';
const MIN_ENLACE = 15, HORAS_SESION = 12;
export const GENERICO_PORTAL = {
  ok: true as const,
  mensaje: 'Si el correo tiene acceso al portal, te enviamos un enlace para entrar. Revisa tu correo (y la carpeta de spam). El enlace vence en 15 minutos.',
};

const hash = (t: string) => createHash('sha256').update(t).digest('hex');
const nuevoToken = () => randomBytes(32).toString('hex');

export interface QuienPortal { usuario: number; empresa: number; nombre: string; correo: string; vence: string }

/** Manda el enlace de entrada a una cuenta activa. Devuelve false si el correo no salió. */
export async function enviarEnlacePortal(usuario: number, ip: string): Promise<boolean> {
  const u = await uno<{ nombre: string; correo: string; empresa: string }>(`SELECT u.nombre, u.correo, coalesce(nullif(e.nombre_comercial, ''), e.nombre) AS empresa
    FROM ocupacional.portal_usuarios u JOIN ocupacional.empresas e ON e.id = u.empresa_id AND e.deleted_at IS NULL
   WHERE u.id = :u AND u.activo AND u.deleted_at IS NULL`, { u: usuario });
  if (!u) return false;
  const t = nuevoToken();
  await ej(`INSERT INTO ocupacional.portal_tokens (usuario_id, tipo, token_hash, vence, ip) VALUES (:u, 'enlace', :h, now() + make_interval(mins => :m), :ip)`,
    { u: usuario, h: hash(t), m: MIN_ENLACE, ip });
  return enviarCorreo(u.correo, u.nombre, `Tu enlace al portal de ${u.empresa}`, 'Entrar al portal de la empresa', [
    `Hola ${u.nombre}: usa el botón para entrar al portal de ${u.empresa}. Ahí ves la nómina con el estado de cada empleado, los certificados de aptitud, las cotizaciones y las facturas.`,
    `El enlace es personal, funciona una sola vez y vence en ${MIN_ENLACE} minutos. La sesión dura ${HORAS_SESION} horas.`,
  ], { texto: 'Entrar al portal', url: urlApp(`portal-empresa/entrar?t=${t}`) }, 'Si no pediste este enlace, ignora este correo: nadie puede entrar sin abrirlo.');
}

/** «Entrar»: la respuesta es siempre la misma, exista o no la cuenta. 5 por correo y 20 por red cada hora. */
export async function pedirEnlacePortal(correo: string, p: Peticion) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new HttpError(400, 'Escribe tu correo.', 'correo');
  if (!(await permitir(`portal:red:${p.ip}`, 20, 3600))) throw new HttpError(429, 'Se pidieron demasiados enlaces desde esta red. Inténtalo dentro de una hora.', 'limite');
  const u = await uno<{ id: number }>(`SELECT id::int FROM ocupacional.portal_usuarios WHERE lower(correo) = :c AND activo AND deleted_at IS NULL`, { c: correo });
  if (u && (await permitir(`portal:correo:${u.id}`, 5, 3600))) {
    await enviarEnlacePortal(u.id, p.ip);
    await registrarLog(0, 'portal_enlace', 'portal', `Se envió el enlace del portal a ${correo}`, p, { referencia: u.id });
  } else await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 600))); // tiempo parecido aunque no se envíe nada
  return GENERICO_PORTAL;
}

async function ponerCookie(valor: string, seg: number) {
  const e = env();
  (await cookies()).set(COOKIE_PORTAL, valor, {
    httpOnly: true, secure: e.COOKIE_SECURE, path: RUTA, maxAge: seg,
    sameSite: e.COOKIE_SAMESITE === 'none' && !e.COOKIE_SECURE ? 'lax' : e.COOKIE_SAMESITE,
  });
}

/** Abre la sesión con el enlace del correo: un solo uso y sin vencer. */
export async function canjearEnlace(token: string, p: Peticion) {
  const fila = await uno<{ id: number; u: number }>(`UPDATE ocupacional.portal_tokens t SET usado_en = now()
     FROM ocupacional.portal_usuarios u
    WHERE t.token_hash = :h AND t.tipo = 'enlace' AND t.usado_en IS NULL AND t.vence > now()
      AND u.id = t.usuario_id AND u.activo AND u.deleted_at IS NULL
   RETURNING t.id::int, u.id::int AS u`, { h: hash(token) });
  if (!fila) throw new HttpError(401, 'El enlace venció o ya se usó. Pide uno nuevo con tu correo.', 'enlace_invalido');
  const s = nuevoToken();
  await ej(`INSERT INTO ocupacional.portal_tokens (usuario_id, tipo, token_hash, vence, ip, agente) VALUES (:u, 'sesion', :h, now() + make_interval(hours => :hs), :ip, :ua)`,
    { u: fila.u, h: hash(s), hs: HORAS_SESION, ip: p.ip, ua: p.ua.slice(0, 255) });
  await ej('UPDATE ocupacional.portal_usuarios SET ultimo_acceso = now() WHERE id = :u', { u: fila.u });
  await registrarLog(0, 'portal_entrar', 'portal', 'Entró al portal de la empresa con su enlace', p, { referencia: fila.u });
  await ponerCookie(s, HORAS_SESION * 3600);
  return { ok: true };
}

/** Quién está en el portal (cookie viva, cuenta activa y empresa sin borrar). Lanza 401 si no hay sesión. */
export async function quienPortal(): Promise<QuienPortal> {
  const t = (await cookies()).get(COOKIE_PORTAL)?.value ?? '';
  const q = /^[a-f0-9]{64}$/.test(t) ? await uno<QuienPortal>(`SELECT u.id::int AS usuario, u.empresa_id::int AS empresa, u.nombre, u.correo,
      to_char(s.vence AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS vence
    FROM ocupacional.portal_tokens s JOIN ocupacional.portal_usuarios u ON u.id = s.usuario_id AND u.activo AND u.deleted_at IS NULL
    JOIN ocupacional.empresas e ON e.id = u.empresa_id AND e.deleted_at IS NULL
   WHERE s.token_hash = :h AND s.tipo = 'sesion' AND s.usado_en IS NULL AND s.vence > now()`, { h: hash(t) }) : null;
  if (!q) throw new HttpError(401, 'Tu sesión del portal terminó. Pide un enlace nuevo con tu correo.', 'sin_sesion');
  return q;
}

/** Salir: cierra la sesión (usado_en marca la sesión cerrada) y borra la cookie. */
export async function salirPortal() {
  const t = (await cookies()).get(COOKIE_PORTAL)?.value ?? '';
  if (/^[a-f0-9]{64}$/.test(t)) await ej(`UPDATE ocupacional.portal_tokens SET usado_en = now() WHERE token_hash = :h AND tipo = 'sesion' AND usado_en IS NULL`, { h: hash(t) });
  (await cookies()).delete({ name: COOKIE_PORTAL, path: RUTA });
  return { ok: true };
}

/** Al desactivar o borrar una cuenta, sus sesiones y enlaces vivos se cierran. */
export const cerrarSesionesPortal = (usuario: number) =>
  ej('UPDATE ocupacional.portal_tokens SET usado_en = now() WHERE usuario_id = :u AND usado_en IS NULL', { u: usuario });
