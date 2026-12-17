import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import {
  imprimirMiConstancia, imprimirMiLiquidacion, imprimirMiPago, miEstimado, miLiquidacion, misConstancias, misLiquidaciones,
} from '@/modulos/honorarios/portal';
import { marcarConforme, objetarMia } from '@/modulos/honorarios/portal-escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * GET /api/mis-honorarios/:accion — portal del médico (hon-4b, P7): solo con «Ver mis honorarios» y solo lo del médico
 * vinculado al usuario conectado (el servicio nunca toma el médico de la petición). Imprimir queda en la bitácora.
 */
export const GET = conAuth<P>('puede_ver_mis_honorarios', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId };
  const s = new URL(req.url).searchParams;
  const id = Number(s.get('id')) || 0;
  const r: Record<string, () => Promise<unknown>> = {
    estimado: () => miEstimado(q), liquidaciones: () => misLiquidaciones(q), liquidacion: () => miLiquidacion(q, id),
    'imprimir-liquidacion': () => imprimirMiLiquidacion(q, id, peticionDe(req)), 'imprimir-pago': () => imprimirMiPago(q, id, peticionDe(req)),
    constancias: () => misConstancias(q), 'imprimir-constancia': () => imprimirMiConstancia(q, Number(s.get('anio')), peticionDe(req)),
  };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

/** POST: objetar una línea (antes de aprobar) o marcar la liquidación «Conforme» (P8). */
export const POST = conAuth<P>('puede_ver_mis_honorarios', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { objetar: () => objetarMia(q, i, p), conforme: () => marcarConforme(q, i, p) };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});
