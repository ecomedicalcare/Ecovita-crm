import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosKiosco, estadoKiosco, marcarKiosco } from '@/modulos/ponche/kiosco';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** /api/kiosco-ponche/:accion — la tableta de recepción (pon-2b, D5): solo con «Kiosco de ponche». */
export const GET = conAuth<P>('puede_usar_kiosco_ponche', async (_req, ctx, { accion }) => {
  if (accion !== 'datos') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await datosKiosco({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
});

export const POST = conAuth<P>('puede_usar_kiosco_ponche', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { estado: () => estadoKiosco(q, i, p), marcar: () => marcarKiosco(q, i, p) };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});
