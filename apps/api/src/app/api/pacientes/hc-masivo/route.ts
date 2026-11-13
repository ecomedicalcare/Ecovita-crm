import { hcMasivoSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { hcMasivo } from '@/modulos/pacientes/impresion/hc';

export const runtime = 'nodejs';

/**
 * POST /api/pacientes/hc-masivo { ids } | { filtros } — historias clínicas (hasta 100) para el ZIP de PDF
 * (pacientes-pdf-masivo.php). La web arma los PDF y el ZIP; aquí se leen los datos y queda en la bitácora.
 */
export const POST = conAuth('puede_ver_historia_clinica', async (req, { usuarioId }) => {
  const b = hcMasivoSchema.parse(await req.json().catch(() => ({})));
  return json(await hcMasivo(usuarioId, b.ids, b.filtros, peticionDe(req)), { headers: { 'Cache-Control': 'no-store, private' } });
});
