import { horariosSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { horario } from '@/modulos/medicos/guardar';
import { idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** PUT /api/medicos/:id/horario { horarios } — solo el horario (guardar_horario). */
export const PUT = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const b = (await req.json().catch(() => ({}))) as { horarios?: unknown };
  return json(await horario(quien(ctx), idDe(p.id), horariosSchema.parse(b.horarios ?? []), peticionDe(req)));
});
