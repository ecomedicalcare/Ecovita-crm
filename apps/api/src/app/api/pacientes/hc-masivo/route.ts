import { hcMasivoSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { peticionDe } from '@/modulos/acceso/peticion';
import { hcMasivo } from '@/modulos/pacientes/impresion/hc';

export const runtime = 'nodejs';

/**
 * POST /api/pacientes/hc-masivo { ids } | { filtros } — historias clínicas (hasta 100) para el ZIP de PDF
 *. La web arma los PDF y el ZIP; aquí se leen los datos y queda en la bitácora.
 */
export const POST = conAuth('puede_ver_historia_clinica', async (req, ctx) => {
  const { usuarioId } = ctx;
  const b = hcMasivoSchema.parse(await req.json().catch(() => ({})));
  // Una sola historia se abre al atender; en lote sale de la clínica mucha información de una vez
  if (b.filtros || b.ids.length > 1) await exigirConfirmacion(req, ctx);
  return json(await hcMasivo(usuarioId, b.ids, b.filtros, peticionDe(req)), { headers: { 'Cache-Control': 'no-store, private' } });
});
