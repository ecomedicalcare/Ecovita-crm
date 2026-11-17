import { json, responderError } from '@/lib/http';
import { validar } from '@/modulos/docmed/pdf';

export const runtime = 'nodejs';

/** GET /api/publico/indicacion?token=… — validación del QR (validar-indicacion.php), sin sesión. Con &pdf=1, los datos del PDF (solo vigente y no anulado). */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try { return json(await validar(s.get('token') ?? '', s.get('pdf') === '1'), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  catch (e) { return responderError(e); }
}
