import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { restaurarEmpSchema } from '@/modulos/empresas/esquemas';
import { papeleraEmp, restaurarEmp } from '@/modulos/empresas/extra';

export const runtime = 'nodejs';

/** GET /api/empresas/papelera — las empresas eliminadas (superadmin) · POST { ids } — restaurarlas. */
export const GET = conAuth('puede_ver_empresas', async (_req, ctx) => json(await papeleraEmp({ uid: ctx.usuarioId, claims: ctx.claims }), { headers: { 'Cache-Control': 'no-store, private' } }));
export const POST = conAuth('puede_ver_empresas', async (req, ctx) => {
  const c = await leerCon(req, restaurarEmpSchema);
  return json(await restaurarEmp({ uid: ctx.usuarioId, claims: ctx.claims }, c.ids, peticionDe(req)));
});
