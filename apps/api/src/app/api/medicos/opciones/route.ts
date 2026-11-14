import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { opciones } from '@/modulos/medicos/ficha';
import { NO_CACHE, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/opciones — permisos, mi médico vinculado, autoperfil y especialidades. */
export const GET = conAuth(null, async (_req, ctx) => json(await opciones(quien(ctx)), NO_CACHE));
