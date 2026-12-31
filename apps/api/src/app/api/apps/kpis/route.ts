import type { RespuestaKpisApps } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { kpisApps } from '@/modulos/apps/kpis';
import { pasosApps } from '@/modulos/apps/pasos';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/**
 * GET /api/apps/kpis — las 8 cifras de la vista aplicaciones. La ruta solo pide sesión: cada cifra revisa su propio
 * permiso en el servicio (puede_ver_facturas, puede_ver_finanzas, puede_ver_contabilidad, puede_ver_citas,
 * puede_ver_pacientes, puede_ver_pacs, puede_ver_tareas) y sin ninguno la lista sale vacía. También los primeros pasos
 * que le faltan a la empresa (map-2), cada uno con su permiso.
 */
export const GET = conAuth(null, async (_req, { usuarioId, claims }) => {
  const [kpis, pasos] = await Promise.all([kpisApps(usuarioId, claims), pasosApps(claims)]);
  return json<RespuestaKpisApps>({ kpis, pasos }, SIN_CACHE);
});
