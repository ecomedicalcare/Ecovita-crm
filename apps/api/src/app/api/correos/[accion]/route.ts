import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { marcaCorreo } from '@/modulos/correos-motor/marca';
import { descartar, fichas, guardar, prueba, publicar, seccionesPermitidas } from '@/modulos/correos-motor/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/correos/:accion — doc-5a, Plantillas › Correos. Cada sección (Certificados, Recetas y órdenes, Facturas) pide el
 * permiso de edición de su módulo; el servicio lo revisa por correo. Sin ninguna sección, 403.
 */
export const GET = conAuth<P>(null, async (_req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (!seccionesPermitidas(q).length) throw new HttpError(403, 'No tienes permiso para editar los correos.', 'permiso');
  if (accion === 'listar') return json({ ...(await fichas(q)), marca: await marcaCorreo() }, SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (!seccionesPermitidas(q).length) throw new HttpError(403, 'No tienes permiso para editar los correos.', 'permiso');
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, p = peticionDe(req);
  const r: Record<string, () => Promise<unknown>> = { guardar: () => guardar(q, i, p), publicar: () => publicar(q, i, p), descartar: () => descartar(q, i, p), prueba: () => prueba(q, i, p) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});
