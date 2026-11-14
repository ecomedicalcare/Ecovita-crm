import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirVer } from '@/modulos/medicos/acceso';
import { dia } from '@/modulos/medicos/dia';
import { NO_CACHE, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/dia — «Mi día» (accion=consultorio). */
export const GET = conAuth<{ id: string }>(null, async (_req, ctx, p) => {
  const id = idDe(p.id);
  await exigirVer(quien(ctx), id);
  return json(await dia(id), NO_CACHE);
});
