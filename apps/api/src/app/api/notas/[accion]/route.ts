import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasNotas } from '@/modulos/notas/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { leerYAnotar } from '@/modulos/acceso/vistas-clinicas';
import { filtrosDe } from '@/modulos/notas/comun';
import { buscarOrigenes, detalleNota, listaNotas, opcionesNotas } from '@/modulos/notas/leer';
import { statsNotas } from '@/modulos/notas/stats';
import { csvNotas } from '@/modulos/notas/csv';
import { anularNota, eliminarNotas } from '@/modulos/notas/escribir';
import { medicoFirmante } from '@/modulos/notas/origen';
import { contextoNota, episodioNotas } from '@/modulos/notas/episodio';
import { adendaNota, firmarNota, guardarNota } from '@/modulos/notas/guardar';
import type { GuardarNota } from '@ecovita/shared';
import { pdfNotas } from '@/modulos/notas/pdf';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/notas/:accion — lecturas de Notas de evolución; mismo permiso que el CRM. */
export const GET = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims };
  const id = Number(sp.get('id')) || 0;
  if (accion === 'csv') return csvNotas(q, filtrosDe(sp), peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesNotas(q), lista: () => listaNotas(filtrosDe(sp), Number(sp.get('page')) || 1), stats: () => statsNotas(sp.get('periodo') ?? '6m'),
    medico: () => medicoFirmante(Number(sp.get('id')) || 0),
    detalle: () => leerYAnotar(q.uid, 'nota_ver', peticionDe(req), detalleNota(id), () => id),
    episodio: () => episodioNotas(q, sp.get('origen') === 'consulta' ? 'consulta' : 'evaluacion', Number(sp.get('id')) || 0),
    nota: () => leerYAnotar(q.uid, 'nota_ver', peticionDe(req), contextoNota(q, id, sp.get('origen') === 'consulta' ? 'consulta' : 'evaluacion', Number(sp.get('origen_id')) || 0), () => id), origenes: () => buscarOrigenes(sp.get('q') ?? '', Number(sp.get('paciente')) || 0),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/notas/:accion — guardar, firmar, adenda, anular y papelera (cada acción revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasNotas, accion, await leerObjeto(req, 5_000_000)), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { anular: () => anularNota(q, i, p), eliminar: () => eliminarNotas(q, i, p),
    guardar: () => guardarNota(q, i as unknown as GuardarNota, p), pdf: () => pdfNotas(q, i, p), firmar: () => firmarNota(q, Number(i.id) || 0, p), adenda: () => adendaNota(q, i, p) };
  return json(await w[accion]!(), SIN_CACHE);
});
