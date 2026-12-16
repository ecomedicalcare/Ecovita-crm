import { responderError } from '@/lib/http';
import { recibirEventos } from '@/modulos/ponche/eventos';

export const runtime = 'nodejs';

/** POST /api/reloj/eventos — eventos HTTP de relojes (pon-3b). Pública a propósito: se entra con la llave del reloj en la cabecera. */
export async function POST(req: Request) {
  try { return await recibirEventos(req); } catch (e) { return responderError(e, 'reloj/eventos'); }
}
