import type { RespuestaKpisApps } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { kpisApps } from '@/modulos/apps/kpis';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/**
 * GET /api/apps/kpis — las 8 cifras de la vista aplicaciones. La ruta solo pide sesión: cada cifra revisa su propio
 * permiso en el servicio (puede_ver_facturas, puede_ver_finanzas, puede_ver_contabilidad, puede_ver_citas,
 * puede_ver_pacientes, puede_ver_pacs, puede_ver_tareas) y sin ninguno la lista sale vacía.
 */
export const GET = conAuth(null, async (_req, { usuarioId, claims }) =>
  json<RespuestaKpisApps>({ kpis: await kpisApps(usuarioId, claims) }, SIN_CACHE),
);
