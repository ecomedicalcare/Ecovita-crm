import { datosUsuarioSchema } from '@ecovita/shared';
import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { HttpError, json } from '@/lib/http';
import { columnaExiste } from '@/modulos/acceso/columnas';
import { cfgNum } from '@/modulos/acceso/config';
import { actualizarDe } from '@/modulos/perfil/admin';
import { leerPerfil } from '@/modulos/perfil/leer';
import { permisosDe } from '@/modulos/usuarios/permisos';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id — perfil de otra persona (superadministrador): cuenta, resumen, seguridad y su límite de dispositivos. */
export const GET = rutaAdmin(async (_req, { id }) => {
  const d = await leerPerfil(id);
  if (!d) throw new HttpError(404, 'Usuario no encontrado.', 'no_encontrado');
  const conLimite = await columnaExiste('admin_users', 'max_sesiones');
  const [f] = conLimite
    ? await sequelize().query<{ m: number | null }>('SELECT max_sesiones AS m FROM admin_users WHERE id = :id', { type: QueryTypes.SELECT, replacements: { id } })
    : [];
  d.admin = { limiteCuenta: f && f.m !== null ? Number(f.m) : null, limiteDefecto: await cfgNum('seg_sesiones_default', 0, 0, 10), conLimite, eco: d.usuario.rol === 'superadmin' || !!(await permisosDe(id)).puede_usar_eco };
  return json(d, { headers: { 'Cache-Control': 'no-store, private' } });
});

/** PUT /api/usuarios/:id — nombre, correo, teléfono y rol (actualizarUsuario del CRM). */
export const PUT = rutaAdmin(async (req, { usuarioId, id, p }) => {
  const d = datosUsuarioSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Datos no válidos.' });
  return json(await actualizarDe(usuarioId, id, d.data, p));
});
