import { ipDe, json, responderError } from '@/lib/http';
import { verificar } from '@/modulos/medicolegal/verificar';

export const runtime = 'nodejs';

/** GET /api/publico/medico-legal?c=DL-…&h=HUELLA — verificación del QR del PDF (documentos_legales_verificar.php), sin sesión. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try { return json(await verificar(s.get('c') ?? '', s.get('h') ?? '', ipDe(req) ?? 'local'), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  catch (e) { return responderError(e); }
}
