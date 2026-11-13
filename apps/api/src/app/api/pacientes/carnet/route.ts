import { idsImpresionSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { carnets } from '@/modulos/pacientes/impresion/carnet';

export const runtime = 'nodejs';

/** GET /api/pacientes/carnet?ids=1,2,3 — datos para imprimir el carnet con QR de uno o varios pacientes (pacientes-carnet.php). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const ids = idsImpresionSchema.parse(new URL(req.url).searchParams.get('ids') ?? '');
  return json(await carnets(ids), { headers: { 'Cache-Control': 'no-store, private' } });
});
