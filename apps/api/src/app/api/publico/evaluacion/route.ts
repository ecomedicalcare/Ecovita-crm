import { ipDe, json, responderError } from '@/lib/http';
import { validarEval } from '@/modulos/evaluaciones/pdf';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * GET /api/publico/evaluacion?token=… — validación del QR de la evaluación médica (evaluacion-3), sin sesión. Solo confirma el
 * documento: estado, vigencia, paciente parcial, empresa y aptitud; ningún dato clínico ni el PDF.
 */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  try { return json(await validarEval((s.get('token') ?? '').trim().toLowerCase(), ipDe(req) ?? 'local'), H); } catch (e) { return responderError(e); }
}
