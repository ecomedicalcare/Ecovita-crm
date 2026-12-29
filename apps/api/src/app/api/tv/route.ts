import { conAuth } from '@/lib/auth/guard';
import { HttpError, json, responderError } from '@/lib/http';
import { estadoTv } from '@/modulos/agenda/tv/estado';
import { tokenValido } from '@/modulos/agenda/tv/enlace';
import { frenar } from '@/modulos/agenda/web/publico';
import { peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/tv — estado de la sala para la pantalla de turnos.
 * Con ?t=<clave de la pantalla>: sin sesión (TV / tablet de la sala). Sin clave: sesión con «Ver citas» (vista previa).
 */
const conSesion = conAuth('puede_ver_citas', async () => json(await estadoTv(), SIN_CACHE));

export async function GET(req: Request, seg: { params: Promise<Record<string, never>> }) {
  const t = new URL(req.url).searchParams.get('t');
  if (t === null) return conSesion(req, seg);
  try {
    // SEG-AG-005: tope por IP (la pantalla pide cada 3 s como mínimo: 200 en 10 min deja margen a dos pantallas por IP)
    await frenar('tv', peticionDe(req).ip, 400, 600);
    if (!(await tokenValido(t))) throw new HttpError(403, 'El enlace de la pantalla no es válido, venció o se cambió. Pide el nuevo a recepción.', 'tv_token');
    return json(await estadoTv(), SIN_CACHE);
  } catch (e) {
    return responderError(e);
  }
}
