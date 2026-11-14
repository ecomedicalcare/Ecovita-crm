import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminarEspecialidad, guardarEspecialidad } from '@/modulos/medicos/papelera';
import { idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** PUT /api/medicos/especialidades/:eid — editar o activar/desactivar (guardar_especialidad / toggle_especialidad). */
export const PUT = conAuth<{ eid: string }>(null, async (req, ctx, p) => json(await guardarEspecialidad(quien(ctx), idDe(p.eid), await req.json().catch(() => ({})), peticionDe(req))));
/** DELETE /api/medicos/especialidades/:eid — solo si ningún médico la usa (eliminar_especialidad). */
export const DELETE = conAuth<{ eid: string }>(null, async (req, ctx, p) => json(await eliminarEspecialidad(quien(ctx), idDe(p.eid), peticionDe(req))));
