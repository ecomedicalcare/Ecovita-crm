import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { centroVal, validarCert } from '@/modulos/certificados/validar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/publico/certificado?token=… | ?codigo=… — validación del QR o del código corto, sin sesión (qr-1).
 * Con &pdf=1&pase=…, los datos del PDF para el paciente (solo vigente). Con ?centro=1, solo el encabezado del centro.
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, pdf = s.get('pdf') === '1';
  try {
    if (s.get('centro') === '1') return json(await centroVal(), H);
    const r = await conBitacora('certificado', ipDe(req) ?? 'local',
      () => validarCert((s.get('token') ?? '').trim().toLowerCase(), s.get('codigo') ?? '', pdf, s.get('pase')),
      (x) => (pdf ? 'ok' : String((x as { estado?: unknown }).estado)), pdf ? 'descarga' : 'consulta');
    return json(r, H);
  } catch (e) { return responderError(e); }
}
