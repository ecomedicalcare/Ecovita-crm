import { conAuth } from '@/lib/auth/guard';
import { HttpError, json, responderError } from '@/lib/http';
import { estadoTv } from '@/modulos/agenda/tv/estado';
import { tokenValido } from '@/modulos/agenda/tv/enlace';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/tv — estado de la sala para la pantalla de turnos (agenda-tv.php?json=1).
 * Con ?t=<clave de la pantalla>: sin sesión (TV / tablet de la sala). Sin clave: sesión con «Ver citas» (vista previa).
 */
const conSesion = conAuth('puede_ver_citas', async () => json(await estadoTv(), SIN_CACHE));

export async function GET(req: Request, seg: { params: Promise<Record<string, never>> }) {
  const t = new URL(req.url).searchParams.get('t');
  if (t === null) return conSesion(req, seg);
  try {
    if (!(await tokenValido(t))) throw new HttpError(403, 'El enlace de la pantalla no es válido o se cambió. Pide el nuevo a recepción.', 'tv_token');
    return json(await estadoTv(), SIN_CACHE);
  } catch (e) {
    return responderError(e);
  }
}
