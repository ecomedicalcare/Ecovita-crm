import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigir, permisos } from '@/modulos/medicos/acceso';
import { especialidades } from '@/modulos/medicos/ficha';
import { guardarEspecialidad } from '@/modulos/medicos/papelera';
import { NO_CACHE, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/especialidades — todas, con cuántos médicos las usan (listar_especialidades). */
export const GET = conAuth(null, async (_req, ctx) => {
  exigir(permisos(quien(ctx)).especialidades);
  return json(await especialidades(true), NO_CACHE);
});
/** POST /api/medicos/especialidades — crear (guardar_especialidad). */
export const POST = conAuth(null, async (req, ctx) => json(await guardarEspecialidad(quien(ctx), 0, await req.json().catch(() => ({})), peticionDe(req))));
