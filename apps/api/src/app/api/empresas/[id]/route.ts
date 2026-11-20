import { empresaSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosEmp, fichaEmp } from '@/modulos/empresas/ficha';
import { exigir, permisosEmp } from '@/modulos/empresas/acceso';
import { editarEmp } from '@/modulos/empresas/guardar';

export const runtime = 'nodejs';
const idDe = (v: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'ID inválido.', 'id_invalido'); return n; };

/** GET /api/empresas/:id — ficha (modo ver); ?editar=1 — los datos del formulario (get_empresa). */
export const GET = conAuth<{ id: string }>('puede_ver_empresas', async (req, ctx, params) => {
  const id = idDe(params.id), q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (new URL(req.url).searchParams.get('editar') === '1') {
    exigir(permisosEmp(q).editar, 'Solo el superadministrador edita empresas.');
    return json(await datosEmp(id), { headers: { 'Cache-Control': 'no-store, private' } });
  }
  return json(await fichaEmp(q, id), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** PUT /api/empresas/:id — editar_empresa (superadmin). */
export const PUT = conAuth<{ id: string }>('puede_ver_empresas', async (req, ctx, params) => {
  const id = idDe(params.id);
  const r = empresaSchema.safeParse(await req.json().catch(() => ({})));
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
  return json(await editarEmp({ uid: ctx.usuarioId, claims: ctx.claims }, id, r.data, peticionDe(req)));
});
