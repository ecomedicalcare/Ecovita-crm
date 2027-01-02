import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { sesionesSchema } from '@/modulos/acceso/esquemas';
import { responder, rutaPerfil } from '@/modulos/perfil/ruta';
import { cerrarOtras, cerrarUna, renombrar } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** POST /api/perfil/sesiones — { accion: 'cerrar_otras' | 'cerrar' | 'renombrar', id?, nombre? } (nunca cierra esta). */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await leerCon(req, sesionesSchema);
  switch (d.accion) {
    case 'cerrar_otras':
      return responder(await cerrarOtras(ctx.usuarioId, ctx.familia, ctx.p), ctx);
    case 'cerrar':
      return responder(await cerrarUna(ctx.usuarioId, d.id, ctx.familia, ctx.p), ctx);
    case 'renombrar':
      return responder(await renombrar(ctx.usuarioId, d.id, d.nombre), ctx);
  }
});
