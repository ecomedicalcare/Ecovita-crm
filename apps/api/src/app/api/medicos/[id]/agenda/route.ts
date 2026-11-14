import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirVer } from '@/modulos/medicos/acceso';
import { agenda } from '@/modulos/medicos/atencion';
import { NO_CACHE, fechaQ, idDe, params, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/agenda?desde=&hasta= — citas del médico (por defecto: 7 días atrás y 30 adelante). */
export const GET = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const id = idDe(p.id);
  await exigirVer(quien(ctx), id);
  const s = params(req);
  const d = (n: number) => new Date(Date.now() + n * 86_400_000);
  return json(await agenda(id, fechaQ(s.get('desde'), d(-7)), fechaQ(s.get('hasta'), d(30))), NO_CACHE);
});
