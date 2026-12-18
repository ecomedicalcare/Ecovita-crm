import { conAuth, type Contexto } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminar, guardar, listar, obtener, publicar } from '@/modulos/documentos-motor/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** doc-1 (E2): mientras el motor está en prueba, solo el superadministrador ve y cambia sus plantillas. */
const soloSuper = (ctx: Contexto) => {
  if (ctx.claims.rol !== 'superadmin') throw new HttpError(403, 'El editor nuevo está en prueba: solo el superadministrador puede usarlo.', 'sin_permiso');
};

/** GET /api/documentos/:accion — plantillas del motor de documentos (listar, obtener). */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  soloSuper(ctx);
  const s = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = { listar: () => listar(s), obtener: () => obtener(Number(s.get('id')) || 0) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/documentos/:accion — guardar, publicar y eliminar; cada una queda en la bitácora. */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  soloSuper(ctx);
  const i = (await req.json().catch(() => ({}))) as unknown;
  const q = { uid: ctx.usuarioId }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardar(q, i, p), publicar: () => publicar(q, i, p), eliminar: () => eliminar(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
