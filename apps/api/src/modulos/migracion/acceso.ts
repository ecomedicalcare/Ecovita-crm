import { esSuperAdmin } from '@ecovita/shared';
import type { Contexto } from '@/lib/auth/guard';
import { HttpError } from '@/lib/http';
import { pgConfigurado } from '@/lib/pg';

/** La migración solo la usa el superadministrador y necesita PostgreSQL configurado en el servidor. */
export function exigirSuperadmin(ctx: Contexto) {
  if (!esSuperAdmin(ctx.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede usar la migración.', 'sin_permiso');
}
export function exigirPg() {
  if (!pgConfigurado()) throw new HttpError(409, 'PostgreSQL no está configurado en el servidor (PGHOST, PGDATABASE, PGUSER, PGPASSWORD).', 'sin_pg');
}
