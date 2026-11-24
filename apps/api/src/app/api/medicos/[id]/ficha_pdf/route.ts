import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { fichaPdf } from '@/modulos/medicos/fichaPdf';
import { NO_CACHE, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/:id/ficha_pdf — datos de la ficha en PDF (medico-ficha-pdf.php); queda en la bitácora. */
export const GET = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const f = await fichaPdf(quien(ctx), idDe(p.id), peticionDe(req));
  if (!f) throw new HttpError(404, 'Médico no encontrado.', 'no_encontrado');
  return json(f, NO_CACHE);
});
