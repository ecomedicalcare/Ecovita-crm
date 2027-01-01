import { guardarPermisosSchema } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { guardarPermisos } from '@/modulos/usuarios/edicion';
import { resumenPermisos } from '@/modulos/usuarios/resumen';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/permisos — qué puede hacer, por sección, con sus valores y la plantilla de su rol. */
export const GET = rutaAdmin(async (_req, { id }) => {
  const u = await uno<{ rol: string }>('SELECT rol FROM seguridad.usuarios WHERE id = :id', { id });
  return json(await resumenPermisos(id, u?.rol ?? ''), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** PUT /api/usuarios/:id/permisos {valores} — guarda sus permisos (solo claves del catálogo, con dependencias). */
export const PUT = rutaAdmin(async (req, ctx) => {
  const { usuarioId, id, p } = ctx;
  await exigirConfirmacion(req, ctx);
  const d = guardarPermisosSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Datos no válidos.' });
  return json(await guardarPermisos(usuarioId, id, d.data.valores, p));
});
