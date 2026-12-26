import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { validarNota } from '@/modulos/notas/validar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/publico/nota?token=… — validación del QR de la nota de evolución, sin sesión (fcu-6). Solo confirma el
 * documento: estado, fechas, paciente enmascarado y médico; ningún dato clínico ni el PDF.
 */
export async function GET(req: Request) {
  const t = (new URL(req.url).searchParams.get('token') ?? '').trim().toLowerCase();
  try { return json(await conBitacora('nota', ipDe(req) ?? 'local', () => validarNota(t), (x) => x.estado), H); } catch (e) { return responderError(e); }
}
