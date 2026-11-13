import { etiquetasSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { guardarEtiquetas } from '@/modulos/pacientes/extra';

export const runtime = 'nodejs';

/** POST /api/pacientes/:id/etiquetas {etiquetas} — etiquetas rápidas (guardar_etiquetas). */
export const POST = conAuth<{ id: string }>('puede_editar_pacientes', async (req, { usuarioId }, params) => {
  const d = etiquetasSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: 'Etiquetas no válidas.' });
  return json(await guardarEtiquetas(usuarioId, Number(params.id) || 0, d.data.etiquetas, peticionDe(req)));
});
