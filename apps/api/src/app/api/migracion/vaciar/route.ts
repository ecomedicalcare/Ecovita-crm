import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { exigirPg, exigirSuperadmin } from '@/modulos/migracion/acceso';
import { vaciarTodo } from '@/modulos/migracion/motor';

export const runtime = 'nodejs';

/**
 * POST /api/migracion/vaciar — borra los datos copiados en PostgreSQL (no toca el esquema ni el MySQL) para volver a
 * copiar desde cero. Solo para la base de prueba; en el corte se usa una vez, antes de la copia final.
 */
export const POST = conAuth(null, async (_req, ctx) => {
  exigirSuperadmin(ctx);
  exigirPg();
  return json({ tablas: await vaciarTodo() });
});
