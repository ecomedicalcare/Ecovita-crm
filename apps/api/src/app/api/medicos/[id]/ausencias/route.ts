import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { ausencias, borrarAusencia, guardarAusencia } from '@/modulos/medicos/ausencias';
import { NO_CACHE, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** /api/medicos/:id/ausencias — ag-1c: ver (quien ve al médico), agregar y quitar (quien puede editarlo). */
export const GET = conAuth<{ id: string }>(null, async (_req, ctx, p) => json(await ausencias(quien(ctx), idDe(p.id)), NO_CACHE));
export const POST = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  return json(await guardarAusencia(quien(ctx), idDe(p.id), b, peticionDe(req)));
});
export const DELETE = conAuth<{ id: string }>(null, async (req, ctx, p) =>
  json(await borrarAusencia(quien(ctx), idDe(p.id), Number(new URL(req.url).searchParams.get('ausencia')) || 0, peticionDe(req))));
