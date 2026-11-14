import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { alternarActivo } from '@/modulos/medicos/guardar';
import { idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** POST /api/medicos/:id/activo — activar o desactivar (toggle_activo_medico). */
export const POST = conAuth<{ id: string }>(null, async (req, ctx, p) => json(await alternarActivo(quien(ctx), idDe(p.id), peticionDe(req))));
