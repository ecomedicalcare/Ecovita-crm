import { filtrosEmpSchema } from '@ecovita/shared';
import { z } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminarEmp } from '@/modulos/empresas/guardar';

export const runtime = 'nodejs';
const cuerpo = z.object({
  ids: z.array(z.number().int().positive()).max(1000).optional(),
  todo: filtrosEmpSchema.pick({ q: true, sector: true, activo: true, correo: true }).optional(),
  motivo: z.string().trim().max(300).default(''),
});

/** POST /api/empresas/eliminar — a la papelera: { ids } (una o la selección) o { todo: filtros } (todas las páginas). */
export const POST = conAuth('puede_ver_empresas', async (req, ctx) => {
  const r = cuerpo.safeParse(await req.json().catch(() => ({})));
  if (!r.success || (!r.data.ids && !r.data.todo)) throw new HttpError(400, 'Pedido inválido.', 'datos_invalidos');
  return json(await eliminarEmp({ uid: ctx.usuarioId, claims: ctx.claims }, r.data, peticionDe(req)));
});
