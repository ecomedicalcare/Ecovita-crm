import { json } from '@/lib/http';
import { rpDe } from '@/modulos/acceso/llaves/rp';
import { listarLlaves, opcionesRegistro, quitarLlave, registrarLlave, renombrarLlave } from '@/modulos/acceso/llaves/perfil';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/** GET /api/perfil/llaves — acc-1, las llaves de acceso de quien pregunta (sin la clave pública). */
export const GET = rutaPerfil(async (_req, ctx) => json({ llaves: await listarLlaves(ctx.usuarioId) }, SIN_CACHE));

/**
 * POST /api/perfil/llaves — { accion }: «opciones» (pide la contraseña → opciones y reto), «registrar» (reto, respuesta,
 * nombre), «renombrar» (id, nombre) y «quitar» (id). Solo sobre las llaves propias.
 */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const id = Number.isSafeInteger(Number(d.id)) && Number(d.id) > 0 ? Number(d.id) : 0;
  switch (d.accion) {
    case 'opciones': {
      const r = await opcionesRegistro(ctx.usuarioId, String(d.password ?? ''), rpDe(req), ctx.p);
      return r.success ? json(r, SIN_CACHE) : responder(r, ctx);
    }
    case 'registrar':
      return responder(await registrarLlave(ctx.usuarioId, String(d.reto ?? ''), d.respuesta, d.nombre, rpDe(req), ctx.p), ctx);
    case 'renombrar':
      return responder(await renombrarLlave(ctx.usuarioId, id, d.nombre, ctx.p), ctx);
    case 'quitar':
      return responder(await quitarLlave(ctx.usuarioId, id, ctx.p), ctx);
    default:
      return json({ success: false, error: 'Acción no válida.' }, { status: 400 });
  }
});
