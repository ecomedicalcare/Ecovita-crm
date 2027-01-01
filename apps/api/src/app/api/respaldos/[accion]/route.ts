import { setTimeout as esperar } from 'node:timers/promises';
import { activarClaveSchema, conectarNubeSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirPg, exigirSuperadmin } from '@/modulos/basedatos/acceso';
import { aceptarBorrados, desconectar, pedirConexion } from '@/modulos/respaldos/nube/conexion';
import { copiarNube } from '@/modulos/respaldos/nube/copiar';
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

/** POST /api/respaldos/clave-nueva · activar-clave · crear · probar (res-3) · nube-conectar · nube-desconectar · nube-copiar ·
 * nube-aceptar-borrados (res-2) */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  exigirSuperadmin(ctx);
  exigirPg();
  if (accion === 'clave-nueva') return json(claveNueva(), SIN_CACHE);
  if (accion === 'activar-clave') {
    const d = activarClaveSchema.parse(await req.json());
    return json(await activarClave(ctx.usuarioId, d.publica, d.password, peticionDe(req)), SIN_CACHE);
  }
  if (accion === 'crear' || accion === 'probar') return json(await crear(ctx.usuarioId, peticionDe(req), accion === 'probar'), SIN_CACHE);
  if (accion === 'nube-conectar') return json(await pedirConexion(ctx.usuarioId, conectarNubeSchema.parse(await req.json()).password, peticionDe(req)), SIN_CACHE);
  if (accion === 'nube-desconectar') return json(await desconectar(ctx.usuarioId, peticionDe(req)), SIN_CACHE);
  if (accion === 'nube-aceptar-borrados') return json(await aceptarBorrados(ctx.usuarioId, peticionDe(req)), SIN_CACHE);
  if (accion === 'nube-copiar') {
    // Puede tardar horas: se espera lo justo para que la pantalla ya lea «copiando» o el resultado
    return json(await Promise.race([copiarNube(), esperar(1500, { ok: true, msg: 'en curso' })]), SIN_CACHE);
  }
  throw noExiste();
});
