import { papeleraSchema } from '@ecovita/shared';
import { json } from '@/lib/http';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { listarPapelera, restaurar } from '@/modulos/usuarios/papelera';

export const runtime = 'nodejs';

/** GET /api/usuarios/papelera?q&p — papelera de usuarios (20 por página, con búsqueda). */
export const GET = soloSuperadmin(async (req) => {
  const u = new URL(req.url).searchParams;
  return json(await listarPapelera(u.get('q')?.trim() ?? '', Number(u.get('p')) || 1), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST /api/usuarios/papelera {accion: restaurar, ids}. Borrar para siempre es de la Papelera general (/api/papelera/borrar). */
export const POST = soloSuperadmin(async (req, { usuarioId, p }) => {
  const d = papeleraSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Datos no válidos.' });
  return json(await restaurar(usuarioId, d.data.ids, p));
});
