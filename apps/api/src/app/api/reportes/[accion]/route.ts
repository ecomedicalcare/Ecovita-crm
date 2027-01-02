import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasReportes } from '@/modulos/reportes/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosRep, excelRep, pdfRep } from '@/modulos/reportes/datos';
import { comercialRep, csvRep } from '@/modulos/reportes/comercialRep';
import { conciliacionInv, csvConciliacion } from '@/modulos/reportes/inventario';
import { csvProduccion, produccionRep } from '@/modulos/reportes/produccionRep';
import { contablesRep } from '@/modulos/reportes/contables';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/reportes/:accion — datos (pantalla) y excel (los mismos datos con membrete; queda en la bitácora). */
export const GET = conAuth<P>('puede_ver_reportes', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'datos') return json(await datosRep(q, s), SIN_CACHE);
  if (accion === 'excel') return json(await excelRep(q, s, peticionDe(req)), SIN_CACHE);
  if (accion === 'comercial') return json(await comercialRep(q, s), SIN_CACHE); // rep-2
  if (accion === 'inventario') return json(await conciliacionInv(q, s), SIN_CACHE); // rep-3
  if (accion === 'produccion') return json(await produccionRep(q, s), SIN_CACHE); // rep-4
  if (accion === 'contables') return json(await contablesRep(q, s), SIN_CACHE); // rep-5
  throw new HttpError(404, 'Acción no encontrada', 'no_encontrado');
});

/** POST /api/reportes/pdf — el PDF se imprime en la pantalla; aquí se registra en la bitácora. */
export const POST = conAuth<P>('puede_ver_reportes', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req), i = porAccion(esquemasReportes, accion, await leerObjeto(req));
  const w: Record<string, () => Promise<unknown>> = { pdf: () => pdfRep(q, i, p), csv: () => csvRep(q, i, p), csv_inventario: () => csvConciliacion(q, i, p), csv_produccion: () => csvProduccion(q, i, p) };
  return json(await w[accion]!());
});
