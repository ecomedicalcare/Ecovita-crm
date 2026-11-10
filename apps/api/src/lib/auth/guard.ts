import { tienePermiso, type AccessClaims, type PermisoPedido } from '@ecovita/shared';
import { HttpError, responderError } from '../http';
import { verificarAccess } from './jwt';

export interface Contexto {
  usuarioId: number;
  claims: AccessClaims;
}

type Handler<P> = (req: Request, ctx: Contexto, params: P) => Promise<Response>;

/**
 * Protege un route handler: exige `Authorization: Bearer <access token>` válido y,
 * opcionalmente, un permiso `puede_*`. Equivale a `requiereLogin()` + `tienePermiso()` del PHP.
 */
export function conAuth<P = Record<string, never>>(permiso: PermisoPedido | null, handler: Handler<P>) {
  return async (req: Request, segmento: { params: Promise<P> }) => {
    try {
      const auth = req.headers.get('authorization') ?? '';
      const [tipo, token] = auth.split(' ');
      if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'No autenticado', 'sin_token');

      let claims: AccessClaims;
      try {
        claims = await verificarAccess(token);
      } catch {
        throw new HttpError(401, 'Sesión vencida o inválida', 'token_invalido');
      }
      if (claims.cpw) throw new HttpError(403, 'Debes cambiar tu contraseña', 'cambio_password');
      if (permiso && !tienePermiso(claims.permisos, claims.rol, permiso)) {
        throw new HttpError(403, 'No tienes permiso para esta acción', 'sin_permiso');
      }
      return await handler(req, { usuarioId: Number(claims.sub), claims }, await segmento.params);
    } catch (e) {
      return responderError(e);
    }
  };
}
