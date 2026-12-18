import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { verificar } from '@/modulos/medicolegal/verificar';

export const runtime = 'nodejs';

/** GET /api/publico/medico-legal?c=TOKEN — o el QR viejo ?c=DL-…&h=HUELLA — verificación sin sesión (qr-1). */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try {
    const r = await conBitacora('medico-legal', ipDe(req) ?? 'local', () => verificar(s.get('c') ?? '', s.get('h') ?? ''), (x) => x.resultado);
    return json(r, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  } catch (e) { return responderError(e); }
}
