import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { desactivar } from '@/modulos/pacientes/acciones';

export const runtime = 'nodejs';

/** POST /api/pacientes/:id/desactivar — queda inactivo y deja de aparecer en la lista (desactivar_paciente). */
export const POST = conAuth<{ id: string }>('puede_eliminar_pacientes', async (req, { usuarioId }, params) =>
  json(await desactivar(usuarioId, Number(params.id) || 0, peticionDe(req))),
);
