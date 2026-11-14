import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { aPapelera } from '@/modulos/medicos/papelera';
import { idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** POST /api/medicos/:id/papelera { motivo } — mover a la papelera (eliminar_medico). */
export const POST = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const b = (await req.json().catch(() => ({}))) as { motivo?: unknown };
  return json(await aPapelera(quien(ctx), idDe(p.id), String(b.motivo ?? '').trim(), peticionDe(req)));
});
