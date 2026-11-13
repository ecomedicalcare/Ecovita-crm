import { filtrosPacientesSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { csv } from '@/modulos/pacientes/rapido';

export const runtime = 'nodejs';

/** GET /api/pacientes/exportar?<filtros> — CSV del filtro actual (accion=exportar_csv). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const f = filtrosPacientesSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const ahora = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santo_Domingo', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(/[-: ]/g, '').replace(/^(\d{8})/, '$1_');
  return new Response(await csv(f), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pacientes_${ahora}.csv"`, 'Cache-Control': 'no-store, private' },
  });
});
