import type { RespuestaPerfil } from '@ecovita/shared';
import { conAuth, type Contexto } from '@/lib/auth/guard';
import { borrarCookieRefresh, emitirSesion } from '@/lib/auth/sesion';
import { json } from '@/lib/http';
import { buscarUsuario } from '@/lib/auth/cuenta';
import { peticionDe } from '../acceso/peticion';
import type { Peticion } from '../acceso/registro';

/**
 * Rutas de Mi perfil: piden sesión y responden aunque falte activar la verificación en dos pasos (es aquí donde se
 * activa), pero no con la contraseña temporal o vencida pendiente (esa se cambia en /cambiar-contrasena).
 */
type HandlerPerfil = (req: Request, ctx: Contexto & { p: Peticion; familia?: string }) => Promise<Response>;

export const rutaPerfil = (h: HandlerPerfil) =>
  conAuth(
    null,
    async (req, ctx) => {
      // La cookie del refresh solo viaja a /api/auth: la familia de este dispositivo va en el access token
      return h(req, { ...ctx, p: peticionDe(req), familia: ctx.claims.fam });
    },
    { conPasosPendientes: '2fa' },
  );

export const cuerpo = async (req: Request) => (await req.json().catch(() => ({}))) as Record<string, unknown>;

/**
 * Respuesta de una acción. Si la cuenta se bloqueó, se borra la cookie (la web vuelve al login); si se pide `renovar`,
 * va la sesión nueva (nombre actualizado, o ya sin el paso «activar 2FA»), en la misma familia de este dispositivo.
 */
export async function responder(r: RespuestaPerfil, ctx: { usuarioId: number; p: Peticion; familia?: string }, renovar = false, dosPasos = false) {
  if (!r.success) {
    if (r.ir) await borrarCookieRefresh();
    return json(r);
  }
  if (!renovar) return json(r);
  const user = await buscarUsuario(ctx.usuarioId);
  if (!user) return json(r);
  const sesion = await emitirSesion(user, { ip: ctx.p.ip, userAgent: ctx.p.ua, familia: ctx.familia, dosPasos });
  return json({ ...r, sesion });
}
