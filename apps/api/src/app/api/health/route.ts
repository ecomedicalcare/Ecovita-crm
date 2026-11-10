import { sequelize } from '@/lib/db';
import { env } from '@/lib/env';
import { json } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Estado de la API y de la conexión a MySQL. Si falla, dice el motivo con un código genérico
 * (nunca valores de variables, hosts ni contraseñas) para poder diagnosticar el despliegue.
 */
export async function GET() {
  try {
    env();
  } catch (e) {
    const faltan = (e instanceof Error ? e.message : '')
      .replace(/^Variables de entorno inválidas: /, '')
      .split('; ')
      .map((p) => p.split(':')[0])
      .filter(Boolean);
    return json({ ok: false, db: 'sin conexión', motivo: 'variables_de_entorno', revisar: faltan }, { status: 503 });
  }

  try {
    await sequelize().authenticate();
    return json({ ok: true, db: 'ok' });
  } catch (e) {
    const tipo = (e as { name?: string })?.name ?? 'Error';
    const motivos: Record<string, string> = {
      SequelizeAccessDeniedError: 'usuario_o_contraseña_incorrectos',
      SequelizeHostNotFoundError: 'host_no_encontrado',
      SequelizeConnectionRefusedError: 'conexion_rechazada',
      SequelizeConnectionTimedOutError: 'tiempo_agotado',
      SequelizeHostNotReachableError: 'host_inalcanzable',
    };
    return json({ ok: false, db: 'sin conexión', motivo: motivos[tipo] ?? tipo }, { status: 503 });
  }
}
