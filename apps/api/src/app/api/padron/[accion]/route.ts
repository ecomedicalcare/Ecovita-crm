import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { buscarPadron, estadoPadron, importarPadron } from '@/modulos/fiscal/padron';

export const runtime = 'nodejs';
export const maxDuration = 300;
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
const MAX = 80 * 1024 * 1024;

/**
 * /api/padron/:accion — padrón de RNC de la DGII (fin-5a). GET buscar?q= (quien factura o lleva contactos), GET estado;
 * POST descargar (lo baja de la DGII) y POST subir (cuerpo = el zip o .TXT tal cual): «Configurar contabilidad».
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'buscar') return json(await buscarPadron(q, sp.get('q') ?? ''), SIN_CACHE);
  if (accion === 'estado') return json(await estadoPadron(q), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'descargar') return json(await importarPadron(q, 'descarga', null, p));
  if (accion === 'subir') {
    if (Number(req.headers.get('content-length') ?? 0) > MAX) throw new HttpError(413, 'El archivo pasa de 80 MB.', 'grande');
    const b = new Uint8Array(await req.arrayBuffer());
    if (b.length > MAX) throw new HttpError(413, 'El archivo pasa de 80 MB.', 'grande');
    return json(await importarPadron(q, 'archivo', b, p));
  }
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});
