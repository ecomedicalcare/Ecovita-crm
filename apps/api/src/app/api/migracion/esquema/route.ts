import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirPg, exigirSuperadmin } from '@/modulos/migracion/acceso';
import { aplicarEsquema } from '@/modulos/migracion/esquema';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** POST /api/migracion/esquema — aplica las migraciones pendientes de sql/pg/ en PostgreSQL. */
export const POST = conAuth(null, async (req, ctx) => {
  exigirSuperadmin(ctx);
  exigirPg();
  const r = await aplicarEsquema();
  await registrarLog(ctx.usuarioId, 'migracion_esquema', 'migracion', `PostgreSQL: ${r.aplicadas.length} migración(es) aplicada(s)`, peticionDe(req), { nuevos: r });
  return json(r);
});
