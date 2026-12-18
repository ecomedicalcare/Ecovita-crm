import { conAuth, type Contexto } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminar, guardar, listar, obtener, publicar } from '@/modulos/documentos-motor/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * doc-2 (F4): las plantillas de certificados las edita quien tiene «Editar certificados» (el mismo permiso de siempre).
 * Los demás tipos de documento siguen solo para el superadministrador hasta su ronda.
 */
const soloCert = (ctx: Contexto, tipo: unknown) => {
  if (ctx.claims.rol !== 'superadmin' && tipo !== 'certificado') throw new HttpError(403, 'Por ahora solo se editan aquí las plantillas de certificados.', 'sin_permiso');
};

/** GET /api/documentos/:accion — plantillas del motor de documentos (listar, obtener). */
export const GET = conAuth<P>('puede_editar_certificados', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  if (accion === 'listar') soloCert(ctx, s.get('tipo'));
  const r: Record<string, () => Promise<unknown>> = { listar: () => listar(s), obtener: async () => { const f = await obtener(Number(s.get('id')) || 0); soloCert(ctx, f.tipo); return f; } };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/documentos/:accion — guardar, publicar y eliminar; cada una queda en la bitácora. */
export const POST = conAuth<P>('puede_editar_certificados', async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown;
  const id = Number((i as { id?: unknown })?.id) || 0;
  if (accion === 'guardar') soloCert(ctx, (i as { tipo?: unknown })?.tipo);
  if (id) soloCert(ctx, (await obtener(id)).tipo);
  const q = { uid: ctx.usuarioId }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardar(q, i, p), publicar: () => publicar(q, i, p), eliminar: () => eliminar(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
