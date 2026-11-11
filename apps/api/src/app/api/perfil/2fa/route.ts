import { json } from '@/lib/http';
import { confirmar2fa, desactivar2fa, iniciar2fa, regenerarCodigos } from '@/modulos/perfil/dosPasos';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/**
 * POST /api/perfil/2fa — { accion }: «iniciar» (secreto nuevo), «confirmar» (código → activa y entrega los códigos de
 * respaldo una vez; renueva la sesión porque ya no falta el paso obligatorio), «desactivar» y «codigos» (piden contraseña).
 */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const pwd = String(d.password ?? '');
  switch (d.accion) {
    case 'iniciar':
      return json(await iniciar2fa(ctx.usuarioId), { headers: { 'Cache-Control': 'no-store' } });
    case 'confirmar':
      return responder(await confirmar2fa(ctx.usuarioId, String(d.token ?? ''), String(d.codigo ?? ''), ctx.p), ctx, true);
    case 'desactivar':
      return responder(await desactivar2fa(ctx.usuarioId, pwd, ctx.p), ctx, true);
    case 'codigos':
      return responder(await regenerarCodigos(ctx.usuarioId, pwd, ctx.p), ctx);
    default:
      return json({ success: false, error: 'Acción no válida.' }, { status: 400 });
  }
});
