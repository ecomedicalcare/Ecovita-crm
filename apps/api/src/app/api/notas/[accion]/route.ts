import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { filtrosDe } from '@/modulos/notas/comun';
import { buscarOrigenes, detalleNota, listaNotas, opcionesNotas } from '@/modulos/notas/leer';
import { statsNotas } from '@/modulos/notas/stats';
import { csvNotas } from '@/modulos/notas/csv';
import { anularNota, eliminarNotas } from '@/modulos/notas/escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/notas/:accion — lecturas de Notas de evolución (nota-evolucion-actions.php); mismo permiso que el CRM. */
export const GET = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'csv') return csvNotas(q, filtrosDe(sp), peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesNotas(q), lista: () => listaNotas(filtrosDe(sp), Number(sp.get('page')) || 1), stats: () => statsNotas(sp.get('periodo') ?? '6m'),
    detalle: () => detalleNota(Number(sp.get('id')) || 0), origenes: () => buscarOrigenes(sp.get('q') ?? '', Number(sp.get('paciente')) || 0),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/notas/:accion — anular y papelera (cada acción revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { anular: () => anularNota(q, i, p), eliminar: () => eliminarNotas(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
