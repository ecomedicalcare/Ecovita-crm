import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cambiarImagen } from '@/modulos/perfil/foto';

export const runtime = 'nodejs';

/** PUT /api/pacientes/:id/foto { b64 } — foto del paciente (b64 vacío = quitarla). lim-5. */
export const PUT = conAuth<{ id: string }>('puede_editar_pacientes', async (req, { usuarioId }, prm) => {
  const id = Number(prm.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Paciente no encontrado.', 'no_encontrado');
  const b = (await req.json().catch(() => ({}))) as { b64?: unknown };
  return json(await cambiarImagen(usuarioId, 'paciente_foto', id, b.b64, 'pacientes', 'Paciente', peticionDe(req)));
});
