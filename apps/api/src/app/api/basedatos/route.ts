import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirSuperadmin } from '@/modulos/basedatos/acceso';
import { estadoBase } from '@/modulos/basedatos/estado';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/basedatos — conexión a PostgreSQL y estado de cada migración del esquema (solo el superadmin). */
export const GET = conAuth(null, async (_req, ctx) => {
  exigirSuperadmin(ctx);
  return json(await estadoBase(), { headers: { 'Cache-Control': 'no-store, private' } });
});
