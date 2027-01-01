import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { detalle, lista, resumen } from '@/modulos/papelera/leer';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * GET /api/papelera/:accion — Papelera general, solo lectura (pap-1): resumen, lista y detalle. Pide sesión; el permiso se
 * revisa por pestaña en el servicio: `puede_ver_papelera` abre todas y el permiso de cada módulo abre la suya (plan §6).
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = { resumen: () => resumen(q), lista: () => lista(q, s), detalle: () => detalle(q, s) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});
