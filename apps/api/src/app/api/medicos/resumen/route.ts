import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { resumen } from '@/modulos/medicos/lista';
import { NO_CACHE, listaVer, quien } from '@/modulos/medicos/rutas';

export const runtime = 'nodejs';

/** GET /api/medicos/resumen — pulso del cuerpo médico (accion=resumen). */
export const GET = conAuth(null, async (_req, ctx) => {
  listaVer(quien(ctx));
  return json(await resumen(), NO_CACHE);
});
