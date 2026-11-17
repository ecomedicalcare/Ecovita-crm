import { ipDe, json, responderError } from '@/lib/http';
import { centroVal, validarCert } from '@/modulos/certificados/validar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/publico/certificado?token=… | ?codigo=… — validación del QR o del código corto (validar-certificado.php), sin sesión.
 * Con &pdf=1, los datos del PDF (solo vigente). Con ?centro=1, solo el encabezado del centro.
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try {
    if (s.get('centro') === '1') return json(await centroVal(), H);
    return json(await validarCert((s.get('token') ?? '').trim(), s.get('codigo') ?? '', s.get('pdf') === '1', ipDe(req) ?? 'local'), H);
  } catch (e) { return responderError(e); }
}
