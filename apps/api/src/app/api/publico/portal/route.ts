import { leerObjeto } from '@/lib/cuerpo';
import { ipDe, json, responderError } from '@/lib/http';
import { entrarPortal, leerPortal } from '@/modulos/visitas/portal';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } };

/**
 * POST /api/publico/portal — portal del paciente, sin sesión del personal (qr-2b, V3–V4).
 * { numero, clave, nacimiento } → entra y devuelve la sesión de 30 minutos con los documentos.
 * { sesion } → vuelve a leer los documentos con la sesión vigente (la sesión nunca va en la URL).
 */
export async function POST(req: Request) {
  try {
    const b = (await leerObjeto(req)) as { sesion?: unknown };
    const ip = ipDe(req) ?? 'local';
    return json(typeof b.sesion === 'string' ? await leerPortal(b.sesion, ip) : await entrarPortal(b, ip), H);
  } catch (e) { return responderError(e); }
}
