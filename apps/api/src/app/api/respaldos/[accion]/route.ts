import { activarClaveSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirPg, exigirSuperadmin } from '@/modulos/basedatos/acceso';
import { activarClave, claveNueva, crear, descargar, estado } from '@/modulos/respaldos/pantalla';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type P = { accion: string };
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
const noExiste = () => new HttpError(404, 'Acción no reconocida.', 'accion');

/** GET /api/respaldos/estado · descargar?id= — respaldos de la base (res-1), solo el superadmin. */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  exigirSuperadmin(ctx);
  exigirPg();
  if (accion === 'estado') return json(await estado(), SIN_CACHE);
  if (accion === 'descargar') return descargar(ctx.usuarioId, Number(new URL(req.url).searchParams.get('id')), peticionDe(req));
  throw noExiste();
});

/** POST /api/respaldos/clave-nueva · activar-clave · crear */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  exigirSuperadmin(ctx);
  exigirPg();
  if (accion === 'clave-nueva') return json(claveNueva(), SIN_CACHE);
  if (accion === 'activar-clave') {
    const d = activarClaveSchema.parse(await req.json());
    return json(await activarClave(ctx.usuarioId, d.publica, d.password, peticionDe(req)), SIN_CACHE);
  }
  if (accion === 'crear') return json(await crear(ctx.usuarioId, peticionDe(req)), SIN_CACHE);
  throw noExiste();
});
