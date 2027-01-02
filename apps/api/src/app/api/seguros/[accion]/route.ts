import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminarArs, guardarArs, listarArs, segurosDe } from '@/modulos/seguros/ars';
import { guardarTarifas, planesDe, tarifasDe } from '@/modulos/seguros/tarifas';
import { crearLote, detalleLote, listarLotes } from '@/modulos/seguros/lotes';
import { pagarLote } from '@/modulos/seguros/pagos';
import { antiguedad, enviarLote } from '@/modulos/seguros/cartera';
import { idempotente } from '@/lib/idempotencia';
import { idInterno, resolverIds } from '@/lib/idPublico';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/seguros/:accion — Seguros (ARS), fin-9a (docs/plan-seguros-ars.md). Entrar pide «Ver facturas»; guardar una ARS pide
 * además «Facturar». GET lista (activas o `todas=1`) y seguros de un paciente (`paciente=ID`); POST guardar.
 */
export const GET = conAuth<P>('puede_ver_facturas', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'lista') return json(await listarArs(q, sp.get('todas') === '1'), SIN_CACHE);
  if (accion === 'paciente') return json(await segurosDe(Number(sp.get('paciente')) || 0), SIN_CACHE);
  if (accion === 'tarifas') return json(await tarifasDe(q, Number(sp.get('ars')) || 0, sp.get('plan') ?? ''), SIN_CACHE); // fin-9b
  // fin-9c: lotes a la ARS y su relación por paciente (de un lote, o la vista previa de un rango)
  if (accion === 'lotes') return json(await listarLotes(q, Number(sp.get('ars')) || 0), SIN_CACHE);
  if (accion === 'lote_detalle') return json(await detalleLote(q, { lote: sp.get('lote') ? await idInterno(q, 'lote_ars', sp.get('lote'), peticionDe(req)) : 0, // fin-14c
 ars: Number(sp.get('ars')) || 0, desde: sp.get('desde') ?? '', hasta: sp.get('hasta') ?? '' }), SIN_CACHE);
  if (accion === 'planes') return json(await planesDe(q, Number(sp.get('ars')) || 0), SIN_CACHE); // fin-9e
  if (accion === 'antiguedad') return json(await antiguedad(q), SIN_CACHE); // fin-9e
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>('puede_ver_facturas', async (req, ctx, { accion }) => {
  const crudo = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims };
  const i = accion === 'lote_envio' || accion === 'lote_pago' ? await idsLote(q, crudo, peticionDe(req)) : crudo;
  if (accion === 'tarifas') return json(await idempotente(req, ctx.usuarioId, `seguros.${accion}`, crudo, () => guardarTarifas(q, i, peticionDe(req)))); // fin-9b
  if (accion === 'lote') return json(await idempotente(req, ctx.usuarioId, `seguros.${accion}`, crudo, () => crearLote(q, i, peticionDe(req)))); // fin-9c
  if (accion === 'lote_envio') return json(await idempotente(req, ctx.usuarioId, `seguros.${accion}`, crudo, () => enviarLote(q, i, peticionDe(req)))); // fin-9e
  if (accion === 'lote_pago') return json(await idempotente(req, ctx.usuarioId, `seguros.${accion}`, crudo, () => pagarLote(q, i, peticionDe(req)))); // fin-9d
  if (accion === 'eliminar') return json(await eliminarArs(q, i, peticionDe(req))); // pap-5
  if (accion !== 'guardar') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await idempotente(req, ctx.usuarioId, `seguros.${accion}`, crudo, () => guardarArs(q, i, peticionDe(req))));
});

/** fin-14c: el lote y los reclamos de sus glosas, por su id público y con el alcance del usuario. */
async function idsLote(q: { uid: number; claims: Parameters<typeof idInterno>[0]['claims'] }, i: Record<string, unknown>, p: ReturnType<typeof peticionDe>) {
  const r = await resolverIds(q, i, { lote_id: 'lote_ars' }, p);
  if (Array.isArray(i.glosas)) r.glosas = await Promise.all((i.glosas as Record<string, unknown>[]).map(async (g) => ({ ...g, reclamo_id: await idInterno(q, 'reclamo_ars', g.reclamo_id, p) })));
  return r;
}
