import { listaPacientesQuery } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { listarPacientes } from '@/modulos/pacientes/servicio';

export const runtime = 'nodejs';

/** GET /api/pacientes — lista de pacientes activos con búsqueda y paginación. */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const filtros = listaPacientesQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return json(await listarPacientes(filtros));
});
