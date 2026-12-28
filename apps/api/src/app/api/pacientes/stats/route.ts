import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { cacheCorta } from '@/lib/cacheCorta';
import { statsPacientes } from '@/modulos/pacientes/stats';

export const runtime = 'nodejs';

/** GET /api/pacientes/stats?periodo=12s|6m|12m — pulso y gráficas (accion=stats). */
/** cap-2: los mismos números para toda la clínica; 60 s en la memoria del servidor (lib/cacheCorta.ts). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const p = new URL(req.url).searchParams.get('periodo') ?? '12s', periodo = ['12s', '6m', '12m'].includes(p) ? p : '12s';
  return json(await cacheCorta(`pacientes:stats:${periodo}`, 60_000, () => statsPacientes(periodo)), { headers: { 'Cache-Control': 'no-store, private' } });
});
