import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { validar } from '@/modulos/docmed/pdf';

export const runtime = 'nodejs';

/**
 * GET /api/publico/indicacion?token=… — validación del QR, sin sesión ni contenido clínico (qr-1). Con &pdf=1&pase=…,
 * los datos del PDF para el paciente que confirmó su fecha de nacimiento (solo vigente y no anulado).
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, pdf = s.get('pdf') === '1', t = (s.get('token') ?? '').trim().toLowerCase();
  try {
    const r = await conBitacora('indicacion', ipDe(req) ?? 'local', () => validar(t, s.get('pase'), pdf),
      (x) => (pdf ? 'ok' : (x as { valido?: boolean; estado?: string }).valido ? 'valido' : String((x as { estado?: string }).estado)), pdf ? 'descarga' : 'consulta');
    return json(r, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  } catch (e) { return responderError(e); }
}
