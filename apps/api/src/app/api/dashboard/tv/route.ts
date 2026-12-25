import { esSuperAdmin, otorgadasDe } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crearEnlace, datosTv, enlaceValido, estadoEnlace, quitarEnlace } from '@/modulos/tablero/tv';
import { panelDe, panelDelPerfil } from '@/modulos/tablero/panel';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/dashboard/tv — datos del modo reunión o TV (sin nombres ni montos).
 * Con ?t=<clave>: sin sesión, solo mientras el enlace no venza. Sin clave: sesión con «Ver dashboard» (modo reunión).
 * Con ?enlace=1 y sesión con «Configurar sistema»: el enlace vigente (o null).
 */
const conSesion = conAuth('puede_ver_dashboard', async (_req, ctx) => {
  // con-5 y con-7: el médico y Recepción tienen sus propias tarjetas, y estas son las cifras de todo el centro
  if (esSuperAdmin(ctx.claims.rol)) return json(await datosTv(), SIN_CACHE);
  const { propio, otorgadas } = await panelDe(ctx.usuarioId, ctx.claims.rol);
  if (propio === 'medico' || propio === 'recepcion') throw new HttpError(403, 'Tu panel no tiene modo reunión. Para usarlo, pide otra vista del panel.', 'sin_permiso');
  return json(await datosTv(otorgadasDe(propio, otorgadas, await panelDelPerfil(propio)), { uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
});
const enlace = conAuth('puede_configurar_sistema', async () => json({ enlace: await estadoEnlace() }, SIN_CACHE));

export async function GET(req: Request, seg: { params: Promise<Record<string, never>> }) {
  const u = new URL(req.url), t = u.searchParams.get('t');
  if (u.searchParams.get('enlace') === '1') return enlace(req, seg);
  if (t === null) return conSesion(req, seg);
  try {
    if (!(await enlaceValido(t))) throw new HttpError(403, 'El enlace del panel venció o se cambió. Pide uno nuevo.', 'tv_token');
    return json(await datosTv(), SIN_CACHE);
  } catch (e) {
    return responderError(e);
  }
}

/** POST /api/dashboard/tv {horas} crea el enlace (vence en 1–168 h); {quitar: true} lo invalida. «Configurar sistema». */
export const POST = conAuth('puede_configurar_sistema', async (req, ctx) => {
  const i = (await req.json().catch(() => ({}))) as { horas?: unknown; quitar?: unknown };
  return json(i.quitar === true ? await quitarEnlace(ctx.usuarioId, peticionDe(req)) : await crearEnlace(ctx.usuarioId, i.horas, peticionDe(req)));
});
