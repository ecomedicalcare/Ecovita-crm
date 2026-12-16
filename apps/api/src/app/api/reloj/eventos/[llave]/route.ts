import { responderError } from '@/lib/http';
import { recibirEventos } from '@/modulos/ponche/eventos';

export const runtime = 'nodejs';

/**
 * POST /api/reloj/eventos/LLAVE — lo mismo que /api/reloj/eventos, para los relojes que no dejan poner cabeceras
 * (Hikvision y Dahua solo piden dirección, puerto y ruta). Pública a propósito: la llave es la de ese reloj.
 */
export async function POST(req: Request, { params }: { params: Promise<{ llave: string }> }) {
  try { return await recibirEventos(req, (await params).llave); } catch (e) { return responderError(e, 'reloj/eventos'); }
}
