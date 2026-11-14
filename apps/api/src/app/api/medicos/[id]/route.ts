import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { HttpError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { medico } from '@/modulos/medicos/ficha';
import { editar } from '@/modulos/medicos/guardar';
import { NO_CACHE, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id — ficha completa con estadísticas y horario (get_medico). */
export const GET = conAuth<{ id: string }>(null, async (_req, ctx, p) => {
  const m = await medico(quien(ctx), idDe(p.id));
  if (!m) throw new HttpError(404, 'Médico no encontrado.', 'no_encontrado');
  return json(m, NO_CACHE);
});
/** PUT /api/medicos/:id — editar perfil (editar_medico). */
export const PUT = conAuth<{ id: string }>(null, async (req, ctx, p) => json(await editar(quien(ctx), idDe(p.id), await req.json().catch(() => ({})), peticionDe(req))));
