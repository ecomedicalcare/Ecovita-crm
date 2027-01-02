import { leerCon } from '@/lib/esquema';
import { passwordSchema } from '@/modulos/acceso/esquemas';
import { cambiarPassword } from '@/modulos/perfil/cuenta';
import { responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/password — cambiar_password: actual + nueva + confirmar; cierra tus otras sesiones (esta sigue). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await leerCon(req, passwordSchema);
  const r = await cambiarPassword(ctx.usuarioId, d.actual, d.nueva, d.confirmar, ctx.familia, ctx.p);
  return responder(r, ctx);
});
