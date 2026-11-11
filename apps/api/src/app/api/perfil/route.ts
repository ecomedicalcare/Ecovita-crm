import { datosPerfilSchema } from '@ecovita/shared';
import { HttpError, json } from '@/lib/http';
import { actualizarDatos } from '@/modulos/perfil/cuenta';
import { leerPerfil } from '@/modulos/perfil/leer';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** GET /api/perfil — tu cuenta, el resumen y el estado de seguridad (perfil.php). */
export const GET = rutaPerfil(async (_req, { usuarioId }) => {
  const d = await leerPerfil(usuarioId);
  if (!d) throw new HttpError(404, 'No se pudo cargar tu perfil.', 'no_encontrado');
  return json(d, { headers: { 'Cache-Control': 'no-store, private' } });
});

/** PUT /api/perfil — actualizar_perfil: nombre, correo (pide la contraseña) y teléfono. */
export const PUT = rutaPerfil(async (req, ctx) => {
  const d = datosPerfilSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Datos no válidos.' });
  return responder(await actualizarDatos(ctx.usuarioId, d.data, ctx.p), ctx, true);
});
