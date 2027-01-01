import { leerObjeto } from '@/lib/cuerpo';
import { ipDe, json, responderError } from '@/lib/http';
import { consultarPase, pedirPase } from '@/modulos/validacion/pase';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/** GET /api/publico/pase?codigo=… — { portal }: si el documento se descarga en el portal con el ticket (qr-2b, V6). */
export async function GET(req: Request) {
  try { return json(await consultarPase(new URL(req.url).searchParams.get('codigo') ?? ''), H); } catch (e) { return responderError(e); }
}

/** POST /api/publico/pase — { codigo, nacimiento } → pase de descarga de 30 minutos (qr-1, Q3). Sin sesión. */
export async function POST(req: Request) {
  try {
    return json(await pedirPase(await leerObjeto(req), ipDe(req) ?? 'local'), H);
  } catch (e) { return responderError(e); }
}
