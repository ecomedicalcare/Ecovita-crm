import { vincularCitaSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { vincularCita } from '@/modulos/pacientes/extra';

export const runtime = 'nodejs';

/** POST /api/pacientes/vincular-cita {citaId, pacienteId} — «Usar este paciente» desde una cita (vincular_cita). */
export const POST = conAuth('puede_editar_citas', async (req, { usuarioId }) => {
  const d = vincularCitaSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: 'Datos incompletos.' });
  return json(await vincularCita(usuarioId, d.data.citaId, d.data.pacienteId, peticionDe(req)));
});
