import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigir, permisos } from '@/modulos/medicos/acceso';
import { vinculables } from '@/modulos/medicos/ficha';
import { NO_CACHE, params, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/usuarios?actual=ID — usuarios sin médico para vincular (solo el superadmin). */
export const GET = conAuth(null, async (req, ctx) => {
  exigir(permisos(quien(ctx)).admin, 'Solo el superadministrador vincula usuarios.');
  return json(await vinculables(Number(params(req).get('actual')) || 0), NO_CACHE);
});
