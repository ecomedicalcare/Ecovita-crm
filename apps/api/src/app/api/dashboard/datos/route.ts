import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { datosDash } from '@/modulos/tablero/datos';

export const runtime = 'nodejs';

/**
 * GET /api/dashboard/datos?rango=&desde=&hasta=&vista= — el panel principal (dash-2). Solo con «Ver dashboard»; cada bloque
 * pide además su propio permiso (modulos/tablero/datos.ts). Server-Timing con lo que tardó cada bloque (D5).
 */
export const GET = conAuth('puede_ver_dashboard', async (req, ctx) => {
  const { datos, tiempos } = await datosDash({ uid: ctx.usuarioId, claims: ctx.claims }, new URL(req.url).searchParams);
  const st = Object.entries(tiempos).map(([n, ms]) => `${n};dur=${ms}`).join(', ');
  return json(datos, { headers: { 'Cache-Control': 'no-store, private', ...(st ? { 'Server-Timing': st } : {}) } });
});
