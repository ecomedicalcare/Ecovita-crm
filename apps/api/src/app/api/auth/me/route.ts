import { pasosDe } from '@/modulos/acceso/pasos';
import { modelos } from '@/models';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { permisosDe, usuarioSesion } from '@/lib/auth/sesion';

export const runtime = 'nodejs';

export const GET = conAuth(null, async (_req, { usuarioId }) => {
  const { AdminUser } = modelos();
  const user = await AdminUser.findByPk(usuarioId);
  if (!user || Number(user.isActive) !== 1) throw new HttpError(401, 'La cuenta ya no está activa', 'inactiva');
  return json(usuarioSesion(user, await permisosDe(user), await pasosDe(user.id)));
}, { conPasosPendientes: true });
