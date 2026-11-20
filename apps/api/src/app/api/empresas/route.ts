import { empresaSchema, filtrosEmpSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crearEmp } from '@/modulos/empresas/guardar';
import { listarEmp } from '@/modulos/empresas/lista';

export const runtime = 'nodejs';
const NO_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
const quien = (ctx: { usuarioId: number; claims: Parameters<typeof listarEmp>[0]['claims'] }) => ({ uid: ctx.usuarioId, claims: ctx.claims });

/** GET /api/empresas?q=&sector=&activo=&correo=&orden=&p= — directorio con pulso (empresas.php › lista). */
export const GET = conAuth('puede_ver_empresas', async (req, ctx) => {
  const s = Object.fromEntries(new URL(req.url).searchParams);
  return json(await listarEmp(quien(ctx), filtrosEmpSchema.parse(s)), NO_CACHE);
});

/** POST /api/empresas — crear_empresa (superadmin). */
export const POST = conAuth('puede_ver_empresas', async (req, ctx) => {
  const r = empresaSchema.safeParse(await req.json().catch(() => ({})));
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
  return json(await crearEmp(quien(ctx), r.data, peticionDe(req)));
});
