import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crearEmpresa, estadoEmpresa, padronEmpresa } from '@/modulos/acceso/empresa';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/empresa/:accion — Seleccionar / crear empresa al entrar. Cada acción exige ser el usuario principal (superadmin
 * dueño, no invitado): estado (la empresa de Mi empresa o ninguna), padron (llenar con el RNC) y crear (solo si no hay).
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'estado') return json(await estadoEmpresa(q), SIN_CACHE);
  if (accion === 'padron') return json(await padronEmpresa(q, sp.get('rnc') ?? ''), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  if (accion === 'crear') return json(await crearEmpresa({ uid: ctx.usuarioId, claims: ctx.claims }, i, peticionDe(req)));
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});
