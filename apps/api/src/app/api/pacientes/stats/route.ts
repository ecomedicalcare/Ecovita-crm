import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { statsPacientes } from '@/modulos/pacientes/stats';

export const runtime = 'nodejs';

/** GET /api/pacientes/stats?periodo=12s|6m|12m — pulso y gráficas (accion=stats). */
export const GET = conAuth('puede_ver_pacientes', async (req) =>
  json(await statsPacientes(new URL(req.url).searchParams.get('periodo') ?? '12s'), { headers: { 'Cache-Control': 'no-store, private' } }),
);
