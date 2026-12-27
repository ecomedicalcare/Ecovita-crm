import { HttpError, json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosTableta, estadoTableta, marcarTableta } from '@/modulos/ponche/tabletas';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type Ctx = { params: Promise<{ accion: string }> };
const llaveDe = (req: Request) => (req.headers.get('x-tableta-llave') ?? '').trim();

/** /api/ponche-tableta/:accion — el enlace propio de la tablet (pon-5). Pública a propósito: se entra con la llave del enlace. */
export async function GET(req: Request, { params }: Ctx) {
  try {
    if ((await params).accion !== 'datos') throw new HttpError(404, 'Acción no reconocida.', 'accion');
    return json(await datosTableta(llaveDe(req), peticionDe(req)), SIN_CACHE);
  } catch (e) { return responderError(e, 'ponche-tableta'); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { accion } = await params;
    const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    const p = peticionDe(req);
    if (accion === 'estado') return json(await estadoTableta(llaveDe(req), i, p), SIN_CACHE);
    if (accion === 'marcar') return json(await marcarTableta(llaveDe(req), i, p), SIN_CACHE);
    throw new HttpError(404, 'Acción no reconocida.', 'accion');
  } catch (e) { return responderError(e, 'ponche-tableta'); }
}
