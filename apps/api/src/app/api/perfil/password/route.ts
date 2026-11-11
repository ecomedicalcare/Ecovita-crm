import { cambiarPassword } from '@/modulos/perfil/cuenta';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/password — cambiar_password: actual + nueva + confirmar; cierra tus otras sesiones (esta sigue). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const r = await cambiarPassword(ctx.usuarioId, String(d.actual ?? ''), String(d.nueva ?? ''), String(d.confirmar ?? ''), ctx.familia, ctx.p);
  return responder(r, ctx);
});
