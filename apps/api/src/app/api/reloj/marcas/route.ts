import { responderError } from '@/lib/http';
import { recibirApi } from '@/modulos/ponche/relojes';

export const runtime = 'nodejs';

/** POST /api/reloj/marcas — API genérica de relojes (pon-3a, R1). Pública a propósito: se entra con la llave del reloj. */
export async function POST(req: Request) {
  try { return await recibirApi(req); } catch (e) { return responderError(e, 'reloj/marcas'); }
}
