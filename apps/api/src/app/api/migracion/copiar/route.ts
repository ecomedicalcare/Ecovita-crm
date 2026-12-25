import { z } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirPg, exigirSuperadmin } from '@/modulos/basedatos/acceso';
import { AREAS, copiarArea } from '@/modulos/migracion/areas';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** POST /api/migracion/copiar { area } — copia un área del MySQL del CRM (solo lectura) a PostgreSQL. Repetible. */
export const POST = conAuth(null, async (req, ctx) => {
  exigirSuperadmin(ctx);
  exigirPg();
  const { area } = z.object({ area: z.enum(AREAS.map((a) => a.clave) as [string, ...string[]]) }).parse(await req.json().catch(() => ({})));
  const r = await copiarArea(area, ctx.usuarioId);
  const filas = r.informe.reduce((t, x) => t + x.escritos, 0);
  await registrarLog(ctx.usuarioId, 'migracion_copia', 'migracion', `Copia a PostgreSQL · ${area}: ${filas} filas${r.ok ? '' : ' (con errores)'}`, peticionDe(req));
  return json(r);
});
