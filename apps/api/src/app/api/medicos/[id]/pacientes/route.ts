import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirVer } from '@/modulos/medicos/acceso';
import { pacientes } from '@/modulos/medicos/atencion';
import { NO_CACHE, idDe, pagina, params, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/pacientes?q=&page= — pacientes atendidos (accion=pacientes). */
export const GET = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const id = idDe(p.id);
  await exigirVer(quien(ctx), id);
  const s = params(req);
  return json(await pacientes(id, (s.get('q') ?? '').trim().slice(0, 80), pagina(s.get('page'))), NO_CACHE);
});
