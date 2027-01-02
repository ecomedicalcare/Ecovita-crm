import { leerCon } from '@/lib/esquema';
import { dispositivoSchema } from '@/modulos/acceso/esquemas';
import { responder, rutaPerfil } from '@/modulos/perfil/ruta';
import { olvidarDispositivo } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** POST /api/perfil/dispositivos — { id } olvida uno; sin id, todos (volverán a pedir el código 2FA). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await leerCon(req, dispositivoSchema);
  return responder(await olvidarDispositivo(ctx.usuarioId, d.id, ctx.p), ctx);
});
