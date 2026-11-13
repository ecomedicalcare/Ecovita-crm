import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { rapido } from '@/modulos/pacientes/rapido';

export const runtime = 'nodejs';

/** GET /api/pacientes/:id/rapido — vista rápida del expediente (accion=detalle). */
export const GET = conAuth<{ id: string }>('puede_ver_pacientes', async (_req, _ctx, params) => {
  const d = await rapido(Number(params.id) || 0);
  if (!d) throw new HttpError(404, 'Paciente no encontrado.', 'no_encontrado');
  return json(d, { headers: { 'Cache-Control': 'no-store, private' } });
});
