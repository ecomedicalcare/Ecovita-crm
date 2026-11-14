import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { selloForma } from '@/modulos/medicos/guardar';
import { idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** PUT /api/medicos/:id/sello { forma } — forma del sello (guardar_sello_forma). */
export const PUT = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const b = (await req.json().catch(() => ({}))) as { forma?: unknown };
  return json(await selloForma(quien(ctx), idDe(p.id), String(b.forma ?? ''), peticionDe(req)));
});
