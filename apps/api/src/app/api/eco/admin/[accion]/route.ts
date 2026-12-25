import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { descartar, ensenar, leerAdmin, quitarFrase } from '@/modulos/eco/admin';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/eco/admin/panel — lo que Eco no supo contestar y lo que ya aprendió (solo superadministrador). */
export const GET = conAuth<P>('puede_gestionar_usuarios', async (_req, _ctx, { accion }) => {
  if (accion !== 'panel') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await leerAdmin(), SIN_CACHE);
});

/** POST /api/eco/admin/{ensenar|descartar|quitar} — cada una queda en la bitácora. */
export const POST = conAuth<P>('puede_gestionar_usuarios', async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { ensenar: () => ensenar(q, i, p), descartar: () => descartar(q, i, p), quitar: () => quitarFrase(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
