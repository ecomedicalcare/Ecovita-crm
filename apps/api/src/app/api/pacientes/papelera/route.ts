import { papeleraPacientesSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { moverPapelera } from '@/modulos/pacientes/acciones';

export const runtime = 'nodejs';

/** POST /api/pacientes/papelera {ids, motivo} — mover uno o varios a la papelera (mover_papelera / _multiple). */
export const POST = conAuth('puede_eliminar_pacientes', async (req, { usuarioId }) => {
  const d = papeleraPacientesSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: 'No se recibió ningún paciente.' });
  return json(await moverPapelera(usuarioId, d.data.ids, d.data.motivo, peticionDe(req)));
});
