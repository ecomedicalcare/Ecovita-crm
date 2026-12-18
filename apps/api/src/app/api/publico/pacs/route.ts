import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { docPublico, imagenPublica, validarPacs } from '@/modulos/pacs/informe/verificar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } };

/**
 * GET /api/publico/pacs?token=… — verificación del QR del informe radiológico, sin sesión (qr-1).
 * Con &pase=… (fecha de nacimiento confirmada): la lista de imágenes · &doc=1 → datos del PDF · &img=ID[&dl=1] → una imagen.
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, t = (s.get('token') ?? '').trim().toLowerCase(), ip = ipDe(req) ?? 'local', pase = s.get('pase');
  try {
    if (s.get('img')) {
      const r = await imagenPublica(t, Number(s.get('img')) || 0, s.get('dl') === '1', ip, pase);
      r.headers.set('X-Robots-Tag', 'noindex, nofollow'); r.headers.set('Referrer-Policy', 'no-referrer');
      return r;
    }
    if (s.get('doc') === '1') return json(await conBitacora('pacs', ip, () => docPublico(t, ip, pase), () => 'ok', 'descarga'), H);
    return json(await conBitacora('pacs', ip, () => validarPacs(t, ip, pase), (x) => x.estado), H);
  } catch (e) { return responderError(e); }
}
