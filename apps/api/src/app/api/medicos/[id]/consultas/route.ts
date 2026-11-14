import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirVer } from '@/modulos/medicos/acceso';
import { consultas } from '@/modulos/medicos/atencion';
import { NO_CACHE, idDe, pagina, params, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/consultas?periodo=hoy|semana|mes&estado=borrador&page= (accion=consultas). */
export const GET = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const id = idDe(p.id);
  await exigirVer(quien(ctx), id);
  const s = params(req);
  return json(await consultas(id, s.get('periodo') ?? '', s.get('estado') ?? '', pagina(s.get('page'))), NO_CACHE);
});
