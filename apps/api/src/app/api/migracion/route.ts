import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirSuperadmin } from '@/modulos/basedatos/acceso';
import { estado } from '@/modulos/migracion/areas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/migracion — conexión a PostgreSQL, migraciones del esquema y, por área, tablas con su conteo en MySQL y la última copia. */
export const GET = conAuth(null, async (_req, ctx) => {
  exigirSuperadmin(ctx);
  return json(await estado(), { headers: { 'Cache-Control': 'no-store, private' } });
});
