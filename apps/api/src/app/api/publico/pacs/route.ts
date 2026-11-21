import { ipDe, json, responderError } from '@/lib/http';
import { docPublico, imagenPublica, validarPacs } from '@/modulos/pacs/informe/verificar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } };

/**
 * GET /api/publico/pacs?token=… — verificación del QR del informe radiológico (verificar-pacs.php), sin sesión.
 * &doc=1 → datos del PDF (solo firmado y vigente) · &img=ID[&dl=1] → una imagen del estudio (firmado, vigente y sin vencer).
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, t = (s.get('token') ?? '').trim().toLowerCase(), ip = ipDe(req) ?? 'local';
  try {
    if (s.get('img')) {
      const r = await imagenPublica(t, Number(s.get('img')) || 0, s.get('dl') === '1', ip);
      r.headers.set('X-Robots-Tag', 'noindex, nofollow'); r.headers.set('Referrer-Policy', 'no-referrer');
      return r;
    }
    return json(s.get('doc') === '1' ? await docPublico(t, ip) : await validarPacs(t, ip), H);
  } catch (e) { return responderError(e); }
}
