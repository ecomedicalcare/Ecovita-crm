import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { detallePapelera } from '@/modulos/usuarios/papelera';

export const runtime = 'nodejs';

/** GET /api/usuarios/papelera/:pid — datos del usuario eliminado (sin la contraseña) y los permisos que tenía. */
export const GET = conAuth<{ pid: string }>(null, async (_req, ctx, params) => {
  if (ctx.claims.rol !== 'superadmin') throw new HttpError(403, 'Solo el superadministrador puede gestionar usuarios.', 'sin_permiso');
  const d = await detallePapelera(Number(params.pid) || 0);
  if (!d) throw new HttpError(404, 'Registro no encontrado.', 'no_encontrado');
  return json(d, { headers: { 'Cache-Control': 'no-store, private' } });
});
