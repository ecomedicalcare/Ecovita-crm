import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { guardarArs, listarArs, segurosDe } from '@/modulos/seguros/ars';
import { guardarTarifas, tarifasDe } from '@/modulos/seguros/tarifas';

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
  if (accion === 'tarifas') return json(await tarifasDe(q, Number(sp.get('ars')) || 0), SIN_CACHE); // fin-9b
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>('puede_ver_facturas', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'tarifas') return json(await guardarTarifas(q, i, peticionDe(req))); // fin-9b
  if (accion !== 'guardar') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await guardarArs(q, i, peticionDe(req)));
});
