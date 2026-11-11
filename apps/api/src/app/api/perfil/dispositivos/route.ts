import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';
import { olvidarDispositivo } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** POST /api/perfil/dispositivos — { id } olvida uno; sin id, todos (volverán a pedir el código 2FA). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const id = d.id === undefined || d.id === null ? null : Number(d.id);
  return responder(await olvidarDispositivo(ctx.usuarioId, id !== null && Number.isFinite(id) ? id : null, ctx.p), ctx);
});
