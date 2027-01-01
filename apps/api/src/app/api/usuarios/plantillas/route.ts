import { plantillaSchema, type PlantillasRoles } from '@ecovita/shared';
import { json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { guardarPlantillaRol, restaurarPlantilla } from '@/modulos/usuarios/edicion';
import { ROLES_PLANTILLA, plantilla, plantillaBase } from '@/modulos/usuarios/permisos';

export const runtime = 'nodejs';

/** GET /api/usuarios/plantillas — permisos por defecto de cada rol y los de fábrica (accion=plantillas). */
export const GET = soloSuperadmin(async () => {
  const r: PlantillasRoles = { plantillas: {}, fabrica: {} };
  for (const rol of ROLES_PLANTILLA) {
    r.plantillas[rol] = await plantilla(rol);
    r.fabrica[rol] = plantillaBase(rol);
  }
  return json(r, { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST /api/usuarios/plantillas {accion: guardar|restaurar, rol, valores?, aplicarATodos?} */
export const POST = soloSuperadmin(async (req, ctx) => {
  const { usuarioId, p } = ctx;
  await exigirConfirmacion(req, ctx);
  const d = plantillaSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Datos no válidos.' });
  const x = d.data;
  return json(x.accion === 'guardar' ? await guardarPlantillaRol(usuarioId, x.rol, x.valores, x.aplicarATodos, p) : await restaurarPlantilla(usuarioId, x.rol, p));
});
