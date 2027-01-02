import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { perfil2faSchema } from '@/modulos/acceso/esquemas';
import { confirmar2fa, desactivar2fa, iniciar2fa, regenerarCodigos, verificarCodigo } from '@/modulos/perfil/dosPasos';
import { responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/**
 * POST /api/perfil/2fa — { accion }: «iniciar» (secreto nuevo), «confirmar» (código → activa y entrega los códigos de
 * respaldo una vez; renueva la sesión porque ya no falta el paso obligatorio), «verificar» (código → esta sesión abre los módulos delicados), «desactivar» y «codigos» (piden contraseña y código).
 */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await leerCon(req, perfil2faSchema);
  switch (d.accion) {
    case 'iniciar':
      return json(await iniciar2fa(ctx.usuarioId), { headers: { 'Cache-Control': 'no-store' } });
    case 'confirmar':
      return responder(await confirmar2fa(ctx.usuarioId, d.token, d.codigo, ctx.p), ctx, true, true);
    case 'verificar':
      return responder(await verificarCodigo(ctx.usuarioId, d.codigo, ctx.p), ctx, true, true);
    case 'desactivar':
      return responder(await desactivar2fa(ctx.usuarioId, d.password, d.codigo, ctx.p), ctx, true);
    case 'codigos':
      return responder(await regenerarCodigos(ctx.usuarioId, d.password, d.codigo, ctx.p), ctx);
  }
});
