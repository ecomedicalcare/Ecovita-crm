import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { buscar } from '@/modulos/pacientes/extra';

export const runtime = 'nodejs';

/** GET /api/pacientes/buscar?q= — búsqueda rápida (buscar_ajax / buscar_paciente_ajax) para el modal y otros módulos. */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const u = new URL(req.url).searchParams;
  return json(await buscar((u.get('q') ?? '').slice(0, 100), Number(u.get('limite')) || 10), { headers: { 'Cache-Control': 'no-store, private' } });
});
