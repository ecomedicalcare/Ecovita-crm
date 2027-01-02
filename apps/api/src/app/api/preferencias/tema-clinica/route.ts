import { esSuperAdmin } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { preferenciasSchema } from '@/modulos/preferencias/esquemas';
import { guardarTemaClinica, temaClinica } from '@/modulos/preferencias/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/** GET /api/preferencias/tema-clinica — el tema de la clínica (cualquiera puede aplicarlo a su usuario). */
export const GET = conAuth(null, async () => json({ tema: await temaClinica() }, SIN_CACHE));

/** PUT /api/preferencias/tema-clinica — guarda la apariencia enviada como tema de la clínica (solo superadministrador). */
export const PUT = conAuth(null, async (req, { usuarioId, claims }) => {
  if (!esSuperAdmin(claims.rol)) throw new HttpError(403, 'Solo el superadministrador guarda el tema de la clínica.', 'sin_permiso');
  const c = await leerCon(req, preferenciasSchema, 60_000);
  return json({ tema: await guardarTemaClinica(usuarioId, c.prefs) }, SIN_CACHE);
});

/** DELETE /api/preferencias/tema-clinica — quita el tema de la clínica (solo superadministrador). */
export const DELETE = conAuth(null, async (_req, { usuarioId, claims }) => {
  if (!esSuperAdmin(claims.rol)) throw new HttpError(403, 'Solo el superadministrador quita el tema de la clínica.', 'sin_permiso');
  await guardarTemaClinica(usuarioId, null);
  return json({ tema: null }, SIN_CACHE);
});
