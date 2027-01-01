import { solicitudSchema } from '@ecovita/shared';
import { json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { aprobar, rechazar } from '@/modulos/usuarios/solicitudes';

export const runtime = 'nodejs';

/** POST /api/usuarios/:id/solicitud {accion: aprobar, rol} | {accion: rechazar, avisar} — solicitudes de acceso. */
export const POST = rutaAdmin(async (req, ctx) => {
  const { usuarioId, id, p } = ctx;
  const d = solicitudSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Datos no válidos.' });
  if (d.data.accion === 'aprobar') await exigirConfirmacion(req, ctx);
  return json(d.data.accion === 'aprobar' ? await aprobar(usuarioId, id, d.data.rol, p) : await rechazar(usuarioId, id, d.data.avisar, p));
});
