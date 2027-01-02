import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crearEmpresaSchema } from '@/modulos/acceso/esquemas';
import { crearEmpresa, estadoEmpresa, padronEmpresa } from '@/modulos/acceso/empresa';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/empresa/:accion — Seleccionar / crear empresa al entrar: estado (la empresa de Mi empresa o ninguna) para todo
 * usuario con sesión; padron (llenar con el RNC) y crear (solo si no hay) para el superadministrador.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'estado') return json(await estadoEmpresa(q), SIN_CACHE);
  if (accion === 'padron') return json(await padronEmpresa(q, sp.get('rnc') ?? ''), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion !== 'crear') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await crearEmpresa({ uid: ctx.usuarioId, claims: ctx.claims }, await leerCon(req, crearEmpresaSchema), peticionDe(req)));
});
