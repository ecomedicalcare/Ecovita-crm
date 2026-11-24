import { json, responderError } from '@/lib/http';
import { validarVenta } from '@/modulos/ventas/pdf';

export const runtime = 'nodejs';

/** GET /api/publico/factura?token=… — validación del QR de una factura o cotización, sin sesión. Con &pdf=1, los datos del PDF (si no está anulada). */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try { return json(await validarVenta(s.get('token') ?? '', s.get('pdf') === '1'), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  catch (e) { return responderError(e); }
}
