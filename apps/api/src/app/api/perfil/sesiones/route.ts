import { json } from '@/lib/http';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';
import { cerrarOtras, cerrarUna, renombrar } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** POST /api/perfil/sesiones — { accion: 'cerrar_otras' | 'cerrar' | 'renombrar', id?, nombre? } (nunca cierra esta). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const id = String(d.id ?? '');
  switch (d.accion) {
    case 'cerrar_otras':
      return responder(await cerrarOtras(ctx.usuarioId, ctx.familia, ctx.p), ctx);
    case 'cerrar':
      return responder(await cerrarUna(ctx.usuarioId, id, ctx.familia, ctx.p), ctx);
    case 'renombrar':
      return responder(await renombrar(ctx.usuarioId, id, String(d.nombre ?? '')), ctx);
    default:
      return json({ success: false, error: 'Acción no válida.' }, { status: 400 });
  }
});
