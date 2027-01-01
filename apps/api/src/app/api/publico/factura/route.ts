import { leerObjeto } from '@/lib/cuerpo';
import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { peticionDe } from '@/modulos/acceso/peticion';
import { aceptarCotizacion } from '@/modulos/ventas/aceptar';
import { validarVenta } from '@/modulos/ventas/pdf';

export const runtime = 'nodejs';

/**
 * GET /api/publico/factura?token=… — validación del QR de una factura o cotización, sin sesión. Con &pdf=1, los datos
 * del PDF (si no está anulada). qr-1 (Q5): el mismo límite y la misma bitácora que los documentos clínicos.
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, pdf = s.get('pdf') === '1';
  try { return json(await conBitacora('factura', ipDe(req) ?? 'local', () => validarVenta(s.get('token') ?? '', pdf), () => 'ok', pdf ? 'descarga' : 'consulta'), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  catch (e) { return responderError(e); }
}

/** POST /api/publico/factura — el cliente acepta una cotización desde su enlace (empresas-5): token, nombre, documento y «Acepto». */
export async function POST(req: Request) {
  try { return json(await aceptarCotizacion(await leerObjeto(req), peticionDe(req)), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  catch (e) { return responderError(e); }
}
