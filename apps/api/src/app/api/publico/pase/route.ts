import { ipDe, json, responderError } from '@/lib/http';
import { pedirPase } from '@/modulos/validacion/pase';

export const runtime = 'nodejs';

/** POST /api/publico/pase — { codigo, nacimiento } → pase de descarga de 30 minutos (qr-1, Q3). Sin sesión. */
export async function POST(req: Request) {
  try {
    return json(await pedirPase(await req.json().catch(() => ({})), ipDe(req) ?? 'local'),
      { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  } catch (e) { return responderError(e); }
}
