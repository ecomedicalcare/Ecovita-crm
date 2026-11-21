import { ipDe, json, responderError } from '@/lib/http';
import { validarRs } from '@/modulos/reporte-salud/validar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/** GET /api/publico/reporte-salud?token=… — validación del QR del Reporte de salud emitido (sin sesión, solo datos agregados). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  try { return json(await validarRs((sp.get('token') ?? '').trim().toLowerCase(), ipDe(req) ?? 'local'), H); } catch (e) { return responderError(e); }
}
