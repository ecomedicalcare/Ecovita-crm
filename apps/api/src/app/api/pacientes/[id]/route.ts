import { pacienteSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosEditar, editarPaciente } from '@/modulos/pacientes/guardar';

export const runtime = 'nodejs';

/** GET /api/pacientes/:id — datos guardados para el formulario de edición. */
export const GET = conAuth<{ id: string }>('puede_editar_pacientes', async (_req, _ctx, params) => {
  const d = await datosEditar(Number(params.id) || 0);
  return d ? json(d, { headers: { 'Cache-Control': 'no-store, private' } }) : json({ error: 'El paciente no existe.' }, { status: 404 });
});

/** PUT /api/pacientes/:id — guardar cambios (editar_paciente). */
export const PUT = conAuth<{ id: string }>('puede_editar_pacientes', async (req, { usuarioId }, params) => {
  const d = pacienteSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Revisa los datos.' });
  return json(await editarPaciente(usuarioId, Number(params.id) || 0, d.data, peticionDe(req)));
});
