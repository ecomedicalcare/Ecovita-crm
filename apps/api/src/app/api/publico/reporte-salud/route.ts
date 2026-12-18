import { ipDe, json, responderError } from '@/lib/http';
import { conBitacora } from '@/lib/validacion';
import { validarRs } from '@/modulos/reporte-salud/validar';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } };

/** GET /api/publico/reporte-salud?token=… — validación del QR del Reporte de salud emitido (sin sesión, solo datos agregados; qr-1). */
export async function GET(req: Request) {
  const t = (new URL(req.url).searchParams.get('token') ?? '').trim().toLowerCase();
  try { return json(await conBitacora('reporte-salud', ipDe(req) ?? 'local', () => validarRs(t), (x) => x.estado), H); } catch (e) { return responderError(e); }
}
