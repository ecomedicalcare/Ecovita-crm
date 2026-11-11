import { desvincularGoogle } from '@/modulos/perfil/cuenta';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/google — desvincular_google (pide la contraseña). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  return responder(await desvincularGoogle(ctx.usuarioId, String(d.password ?? ''), ctx.p), ctx);
});
