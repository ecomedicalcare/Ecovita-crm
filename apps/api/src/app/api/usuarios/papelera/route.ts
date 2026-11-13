import { papeleraSchema } from '@ecovita/shared';
import { json } from '@/lib/http';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { eliminar, listarPapelera, restaurar } from '@/modulos/usuarios/papelera';

export const runtime = 'nodejs';

/** GET /api/usuarios/papelera?q&p — papelera de usuarios (20 por página, con búsqueda). */
export const GET = soloSuperadmin(async (req) => {
  const u = new URL(req.url).searchParams;
  return json(await listarPapelera(u.get('q')?.trim() ?? '', Number(u.get('p')) || 1), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST /api/usuarios/papelera {accion: restaurar|eliminar, ids} | {accion: vaciar} */
export const POST = soloSuperadmin(async (req, { usuarioId, p }) => {
  const d = papeleraSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Datos no válidos.' });
  const x = d.data;
  if (x.accion === 'restaurar') return json(await restaurar(usuarioId, x.ids, p));
  return json(await eliminar(usuarioId, x.accion === 'vaciar' ? 'todo' : x.ids, p));
});
