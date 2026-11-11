import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { json } from '@/lib/http';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { resumenPermisos } from '@/modulos/usuarios/resumen';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/permisos — qué puede hacer, por sección (solo lectura; se editan en Usuarios). */
export const GET = rutaAdmin(async (_req, { id }) => {
  const [u] = await sequelize().query<{ rol: string }>('SELECT rol FROM admin_users WHERE id = :id', { type: QueryTypes.SELECT, replacements: { id } });
  return json(await resumenPermisos(id, u?.rol ?? ''), { headers: { 'Cache-Control': 'no-store, private' } });
});
