import { VISTAS_MEDICOS } from '@ecovita/shared';
import { z } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crear } from '@/modulos/medicos/guardar';
import { listar } from '@/modulos/medicos/lista';
import { NO_CACHE, listaVer, params, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos?vista=&q=&esp= — directorio (accion=listar). */
export const GET = conAuth(null, async (req, ctx) => {
  const q = quien(ctx);
  listaVer(q);
  const s = params(req);
  const f = { vista: z.enum(VISTAS_MEDICOS).catch('activos').parse(s.get('vista') ?? 'activos'), q: (s.get('q') ?? '').trim().slice(0, 80), esp: Number(s.get('esp')) || 0 };
  return json(await listar(q, f), NO_CACHE);
});

/** POST /api/medicos — registrar un médico (superadmin) o crear mi propio perfil (accion=crear_medico). */
export const POST = conAuth(null, async (req, ctx) => json(await crear(quien(ctx), await req.json().catch(() => ({})), peticionDe(req))));
