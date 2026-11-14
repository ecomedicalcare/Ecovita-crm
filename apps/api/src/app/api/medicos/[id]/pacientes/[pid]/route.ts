import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { evolucion } from '@/modulos/medicos/atencion';
import { NO_CACHE, exigirEvolucion, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/pacientes/:pid — evolución del paciente consulta a consulta. */
export const GET = conAuth<{ id: string; pid: string }>(null, async (_req, ctx, p) => {
  const id = idDe(p.id);
  const pid = idDe(p.pid);
  await exigirEvolucion(quien(ctx), id, pid);
  return json(await evolucion(pid), NO_CACHE);
});
