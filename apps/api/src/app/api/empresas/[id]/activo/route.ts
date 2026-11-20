import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { alternarActivo } from '@/modulos/empresas/guardar';

export const runtime = 'nodejs';

/** POST /api/empresas/:id/activo — toggle_activo_empresa (superadmin). */
export const POST = conAuth<{ id: string }>('puede_ver_empresas', async (req, ctx, params) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'ID inválido.', 'id_invalido');
  return json(await alternarActivo({ uid: ctx.usuarioId, claims: ctx.claims }, id, peticionDe(req)));
});
