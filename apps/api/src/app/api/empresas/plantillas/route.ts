import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { elegirPlantillaSchema, plantillaCorreoSchema, probarPlantillaSchema } from '@/modulos/empresas/esquemas';
import { eliminarPlantilla, guardarPlantilla, listarPlantillas, predeterminarPlantilla, probarPlantilla } from '@/modulos/empresas/plantillas';

export const runtime = 'nodejs';

/** GET /api/empresas/plantillas — plantillas de correo a empresas (puede_cfg_notificaciones, se exige en el servicio). */
export const GET = conAuth('puede_ver_empresas', async (_req, ctx) => json(await listarPlantillas({ uid: ctx.usuarioId, claims: ctx.claims }), { headers: { 'Cache-Control': 'no-store, private' } }));

/** POST /api/empresas/plantillas?accion=guardar|predeterminar|eliminar|probar */
export const POST = conAuth('puede_ver_empresas', async (req, ctx) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const a = new URL(req.url).searchParams.get('accion');
  if (a === 'guardar') return json(await guardarPlantilla(q, await leerCon(req, plantillaCorreoSchema, 60_000), p));
  if (a === 'predeterminar') return json(await predeterminarPlantilla(q, (await leerCon(req, elegirPlantillaSchema)).id, p));
  if (a === 'eliminar') return json(await eliminarPlantilla(q, (await leerCon(req, elegirPlantillaSchema)).id, p));
  if (a === 'probar') return json(await probarPlantilla(q, await leerCon(req, probarPlantillaSchema, 60_000), p));
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});
