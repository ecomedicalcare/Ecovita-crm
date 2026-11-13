import { conAuth, type Contexto } from '@/lib/auth/guard';
import { HttpError } from '@/lib/http';
import { peticionDe } from '../acceso/peticion';
import type { Peticion } from '../acceso/registro';

/**
 * Rutas del perfil de otra persona (perfil.php?id=X): solo el superadministrador y nunca sobre su propia cuenta (esa es
 * Mi perfil). `id` llega validado.
 */
type HandlerAdmin = (req: Request, ctx: Contexto & { p: Peticion; id: number }) => Promise<Response>;

export const rutaAdmin = (h: HandlerAdmin) =>
  conAuth<{ id: string }>(null, async (req, ctx, params) => {
    if (ctx.claims.rol !== 'superadmin') throw new HttpError(403, 'Solo el superadministrador puede administrar otras cuentas.', 'sin_permiso');
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Usuario no encontrado.', 'no_encontrado');
    if (id === ctx.usuarioId) throw new HttpError(409, 'Es tu propia cuenta: usa Mi perfil.', 'propia');
    return h(req, { ...ctx, p: peticionDe(req), id });
  });

/** Rutas de Gestión de usuarios sin una persona concreta (lista, alta…): solo el superadministrador. */
type HandlerSuper = (req: Request, ctx: Contexto & { p: Peticion }) => Promise<Response>;
export const soloSuperadmin = (h: HandlerSuper) =>
  conAuth(null, async (req, ctx) => {
    if (ctx.claims.rol !== 'superadmin') throw new HttpError(403, 'Solo el superadministrador puede gestionar usuarios.', 'sin_permiso');
    return h(req, { ...ctx, p: peticionDe(req) });
  });
