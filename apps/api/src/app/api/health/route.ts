import { readdirSync } from 'node:fs';
import { q } from '@/lib/pg';
import { env } from '@/lib/env';
import { json } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Estado de la API y de la conexión a PostgreSQL. Si falla, dice el motivo con un código genérico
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
    // Solo nombres de archivo (nunca contenido) para ver si el .env está mal nombrado o en otra carpeta.
    let parecidos: string[] = [];
    try {
      parecidos = readdirSync(process.cwd()).filter((n) => /env/i.test(n)).slice(0, 10);
    } catch {
      // carpeta ilegible: se deja vacío
    }
    return json(
      {
        ok: false,
        db: 'sin conexión',
        motivo: 'variables_de_entorno',
        revisar: faltan,
        archivo_env_cargado: process.env.ECOVITA_ENV_ARCHIVO ?? null,
        archivos_parecidos_en_la_carpeta: parecidos,
      },
      { status: 503 },
    );
  }

  try {
    await q('SELECT 1');
    return json({ ok: true, db: 'ok' });
  } catch (e) {
    // Un error de conexión puede venir agrupado (AggregateError: IPv4 e IPv6): se toma el código del primero
    const err = e as { code?: string; name?: string; errors?: { code?: string }[] };
    if (!err.code && err.errors?.[0]?.code) err.code = err.errors[0].code;
    const motivos: Record<string, string> = {
      '28P01': 'usuario_o_contraseña_incorrectos',
      '3D000': 'base_no_existe',
      ENOTFOUND: 'host_no_encontrado',
      ECONNREFUSED: 'conexion_rechazada',
      ETIMEDOUT: 'tiempo_agotado',
      EHOSTUNREACH: 'host_inalcanzable',
    };
    return json({ ok: false, db: 'sin conexión', motivo: motivos[err.code ?? ''] ?? err.code ?? err.name ?? 'Error' }, { status: 503 });
  }
}
