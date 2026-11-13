import { completarSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { completarDatos } from '@/modulos/pacientes/extra';

export const runtime = 'nodejs';

/** POST /api/pacientes/:id/completar — «Revisión de datos»: guarda solo lo escrito (completar_datos). */
export const POST = conAuth<{ id: string }>('puede_editar_pacientes', async (req, { usuarioId }, params) => {
  const d = completarSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Revisa los datos.' });
  return json(await completarDatos(usuarioId, Number(params.id) || 0, d.data, peticionDe(req)));
});
