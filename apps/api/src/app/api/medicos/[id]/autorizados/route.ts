import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { autorizados, autorizar, desautorizar } from '@/modulos/medicos/autorizados';
import { NO_CACHE, idDe, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** /api/medicos/:id/autorizados — quién emite a su nombre: ver (quien ve al médico), agregar y quitar (el propio médico o el superadministrador). */
export const GET = conAuth<{ id: string }>(null, async (_req, ctx, p) => json(await autorizados(quien(ctx), idDe(p.id)), NO_CACHE));
export const POST = conAuth<{ id: string }>(null, async (req, ctx, p) => {
  const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  return json(await autorizar(quien(ctx), idDe(p.id), Number(b.usuario_id) || 0, peticionDe(req)));
});
export const DELETE = conAuth<{ id: string }>(null, async (req, ctx, p) =>
  json(await desautorizar(quien(ctx), idDe(p.id), Number(new URL(req.url).searchParams.get('usuario')) || 0, peticionDe(req))));
