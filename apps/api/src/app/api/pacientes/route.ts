import { filtrosPacientesSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { listarPacientes } from '@/modulos/pacientes/lista';

export const runtime = 'nodejs';

/** GET /api/pacientes?q&chip&sexo&edad&seguro&empresa&desde&hasta&orden&page — lista de activos (accion=listar). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const f = filtrosPacientesSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return json(await listarPacientes(f), { headers: { 'Cache-Control': 'no-store, private' } });
});
