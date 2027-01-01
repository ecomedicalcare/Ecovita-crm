import { randomBytes } from 'node:crypto';
import { CANALES_CHAT, NOMBRE_CHAT, esSuperAdmin, guardarCanalSchema, type CanalChat, type PanelCanales } from '@ecovita/shared';
import { cifrar, descifrar } from '@/lib/cifrado';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import { ej, num, tx } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { pedirPlantillas, probarInstagram, probarMessenger, probarWhatsapp, renovarInstagram, type Cuenta } from './meta';

/** eco-8b · Los canales, apagados de fábrica. El token y la clave secreta se guardan cifrados y no vuelven a salir. */
interface Canal { activo: boolean; cuenta: string; nombre: string; token_en?: string; /** WhatsApp Business: de ahí salen las plantillas. */ negocio?: string }
interface Guardado extends Record<CanalChat, Canal> { tope: number; verificar: string }
const AJUSTES = 'canales_chat', TOKEN: Record<CanalChat, string> = { whatsapp: 'canal_wa_token', instagram: 'canal_ig_token', messenger: 'canal_ms_token' };
const SECRETO: Record<CanalChat, string> = { whatsapp: 'canal_wa_secreto', instagram: 'canal_ig_secreto', messenger: 'canal_ms_secreto' };
const VACIO: Canal = { activo: false, cuenta: '', nombre: '' };

async function ajustes(): Promise<Guardado> {
  let g: Partial<Guardado> = {};
  try { g = (JSON.parse(await cfgTexto(AJUSTES, '{}')) as Partial<Guardado> | null) ?? {}; } catch { /* dañado: apagado */ }
  return { whatsapp: { ...VACIO, ...g.whatsapp }, instagram: { ...VACIO, ...g.instagram }, messenger: { ...VACIO, ...g.messenger }, tope: g.tope ?? 1000, verificar: g.verificar ?? '' };
}
/** Vacío si no hay o si cambió la clave de cifrado del servidor. */
async function secreto(k: string): Promise<string> {
  const v = await cfgTexto(k, '');
  if (!v) return '';
  try { return descifrar(Buffer.from(v, 'base64')).toString('utf8'); } catch { return ''; }
}
const guardar = (k: string, x: string, c?: Parameters<typeof ej>[2]) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'recepcion', now())
  ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k, x }, c);
const enBase = (x: string) => cifrar(Buffer.from(x, 'utf8')).toString('base64');

export const secretos = async () => [...new Set(await Promise.all(CANALES_CHAT.map((c) => secreto(SECRETO[c]))))].filter(Boolean);
export const claveVerificar = async () => (await ajustes()).verificar;
export const topeMes = async () => (await ajustes()).tope;
/** La cuenta lista para usarse, o null: apagada o sin conectar. */
export async function cuentaDe(canal: CanalChat): Promise<Cuenta | null> {
  const a = (await ajustes())[canal], token = a.activo && a.cuenta ? await secreto(TOKEN[canal]) : '';
  return token ? { canal, cuenta: a.cuenta, token } : null;
}
/** La cuenta de WhatsApp Business, si se puso su identificador y WhatsApp está encendido. */
export async function negocioDe(): Promise<{ negocio: string; token: string } | null> {
  const a = (await ajustes()).whatsapp, c = a.negocio ? await cuentaDe('whatsapp') : null;
  return c ? { negocio: a.negocio!, token: c.token } : null;
}
export const encendidos = async (): Promise<CanalChat[]> => { const a = await ajustes(); return CANALES_CHAT.filter((c) => a[c].activo); };

export const INICIO_MES = `date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo'`;
export const enviadosMes = () => num(`SELECT count(*) FROM sistema.conversacion_mensajes m JOIN sistema.conversaciones c ON c.id = m.conversacion_id
  WHERE c.canal = 'whatsapp' AND m.autor <> 'paciente' AND m.estado <> 'fallido' AND m.creado_en >= ${INICIO_MES}`);

export async function leerCanales(): Promise<PanelCanales> {
  let a = await ajustes();
  // La clave de verificación nace sola la primera vez que se abre el panel
  if (!a.verificar) {
    a = { ...a, verificar: randomBytes(18).toString('base64url') };
    await guardar(AJUSTES, JSON.stringify(a));
    recargarConfig();
  }
  const uno = async (canal: CanalChat) => ({ canal, activo: a[canal].activo, numero: canal === 'whatsapp' ? a[canal].cuenta : '', negocio: a[canal].negocio ?? '', cuenta: a[canal].nombre, con_token: !!(await secreto(TOKEN[canal])), con_secreto: !!(await secreto(SECRETO[canal])) });
  const [whatsapp, instagram, messenger, enviados_mes] = await Promise.all([uno('whatsapp'), uno('instagram'), uno('messenger'), enviadosMes()]);
  return { canales: { whatsapp, instagram, messenger }, webhook: `${env().APP_URL.replace(/\/$/, '')}/api/publico/meta`, verificar: a.verificar, tope: a.tope, enviados_mes: Number(enviados_mes) };
}

/** Guarda un canal. Para encenderlo comprueba con Meta que el token sirve: nunca queda encendido algo que no contesta. */
export async function guardarCanal(q: Quien, cuerpo: unknown, p: Peticion) {
  if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede conectar los canales.', 'sin_permiso');
  const v = guardarCanalSchema.safeParse(cuerpo);
  if (!v.success) throw new HttpError(422, v.error.issues[0]!.message, String(v.error.issues[0]!.path[0] ?? 'datos'));
  const i = v.data, k = i.canal, a = await ajustes(), token = i.token || (await secreto(TOKEN[k])), clave = i.secreto || (await secreto(SECRETO[k]));
  let canal: Canal = { ...a[k], activo: i.activo, ...(k === 'whatsapp' && { cuenta: i.numero, negocio: i.negocio }) };
  if (i.activo) {
    if (k === 'whatsapp' && !i.numero) throw new HttpError(422, 'Falta el identificador del número.', 'numero');
    if (!token) throw new HttpError(422, 'Falta el token de acceso.', 'token');
    if (!clave) throw new HttpError(422, 'Falta la clave secreta de la app: con ella se sabe que el mensaje viene de Meta.', 'secreto');
    if (!env().APP_URL) throw new HttpError(422, 'Falta la dirección de Ecognia en el servidor (APP_URL).', 'activo');
    const r = k === 'whatsapp' ? await probarWhatsapp(i.numero, token) : await (k === 'instagram' ? probarInstagram : probarMessenger)(token);
    if (!r.ok) throw new HttpError(422, r.error, 'token');
    // El identificador se comprueba leyendo sus plantillas: si no sirve, se dice aquí y no al escribirle a un paciente
    const t = k === 'whatsapp' && i.negocio ? await pedirPlantillas(token, i.negocio) : null;
    if (t && !t.ok) throw new HttpError(422, `No se pudieron leer las plantillas. ${t.error}`, 'negocio');
    canal = { ...canal, activo: true, cuenta: r.cuenta, nombre: r.nombre, token_en: i.token ? new Date().toISOString() : (a[k].token_en ?? new Date().toISOString()) };
  }
  await tx(async (t) => {
    await guardar(AJUSTES, JSON.stringify({ ...a, tope: k === 'whatsapp' ? i.tope : a.tope, [k]: canal }), t);
    if (i.token) await guardar(TOKEN[k], enBase(i.token), t);
    if (i.secreto) await guardar(SECRETO[k], enBase(i.secreto), t);
  });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', `Recepcionista por ${NOMBRE_CHAT[k]} ${i.activo ? 'encendida' : 'apagada'}`, p, { nuevos: { canal: k, activo: i.activo, cuenta: canal.nombre, tope: i.tope, token: i.token ? 'nuevo' : 'igual', secreto: i.secreto ? 'nuevo' : 'igual' } });
  return { ok: true, mensaje: i.activo ? `Conectada con ${canal.nombre || NOMBRE_CHAT[k]}. La recepcionista ya contesta por ${NOMBRE_CHAT[k]}.` : `Guardado. ${NOMBRE_CHAT[k]} está apagado.` };
}

/** Lo llama la tarea programada: a los 30 días cambia el token de Instagram por uno nuevo. */
export async function renovarToken(): Promise<void> {
  const a = await ajustes(), c = await cuentaDe('instagram');
  if (!c || Date.now() - Date.parse(a.instagram.token_en ?? '') < 30 * 86_400_000) return;
  const nuevo = await renovarInstagram(c.token);
  if (!nuevo) return console.error('[conversaciones] Instagram no renovó el token');
  await tx(async (t) => {
    await guardar(TOKEN.instagram, enBase(nuevo), t);
    await guardar(AJUSTES, JSON.stringify({ ...a, instagram: { ...a.instagram, token_en: new Date().toISOString() } }), t);
  });
  recargarConfig();
}
