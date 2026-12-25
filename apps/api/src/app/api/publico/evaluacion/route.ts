import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { validarEval } from '@/modulos/evaluaciones/pdf';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/publico/evaluacion?token=… — validación del QR de la evaluación médica, sin sesión (qr-1). Solo confirma el
 * documento: estado, vigencia, paciente enmascarado, empresa y aptitud; ningún dato clínico ni el PDF.
 */
export async function GET(req: Request) {
  const t = (new URL(req.url).searchParams.get('token') ?? '').trim().toLowerCase();
  try { return json(await conBitacora('evaluacion', ipDe(req) ?? 'local', () => validarEval(t), (x) => x.estado), H); } catch (e) { return responderError(e); }
}
