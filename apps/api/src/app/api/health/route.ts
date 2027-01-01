import { readdirSync } from 'node:fs';
import { pg, q } from '@/lib/pg';
import { env } from '@/lib/env';
import { timingSafeEqual } from 'node:crypto';
import { ipDe, json } from '@/lib/http';
import { resumenTiempos } from '@/lib/medicion';

/**
 * Detalle del diagnóstico (nombres de variables que faltan y de archivos .env de la carpeta) solo desde el propio servidor
 * o con la clave de las tareas programadas (X-Cron-Key). Para el resto, solo «ok / sin conexión» (auditoría H-08).
 */
function conDetalle(req: Request) {
  const ip = ipDe(req);
  // En producción iisnode siempre agrega la IP; si faltara, no se da el detalle. En desarrollo no hay proxy que la ponga.
  if (!ip && process.env.NODE_ENV !== 'production') return true;
  if (ip && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)) return true;
  const clave = process.env.CRON_SECRET ?? '', dada = req.headers.get('x-cron-key') ?? '';
  return !!clave && clave.length === dada.length && timingSafeEqual(Buffer.from(clave), Buffer.from(dada));
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Estado de la API y de la conexión a PostgreSQL. Si falla, dice el motivo con un código genérico
 * (nunca valores de variables, hosts ni contraseñas) para poder diagnosticar el despliegue.
 */
export async function GET(req: Request) {
  const detalle = conDetalle(req);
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
        ...(detalle && { revisar: faltan, archivo_env_cargado: process.env.ECOVITA_ENV_ARCHIVO ?? null, archivos_parecidos_en_la_carpeta: parecidos }),
      },
      { status: 503 },
    );
  }

  try {
    await q('SELECT 1');
    // cap-1: con detalle (servidor o X-Cron-Key), las rutas más lentas de este proceso: p50, p95 y cuántas pasaron de 500 ms
    const p = pg();
    return json({ ok: true, db: 'ok', ...(detalle && { tiempos: resumenTiempos(), pool: { total: p.totalCount, libres: p.idleCount, esperando: p.waitingCount } }) });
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
    return json({ ok: false, db: 'sin conexión', ...(detalle && { motivo: motivos[err.code ?? ''] ?? err.code ?? err.name ?? 'Error' }) }, { status: 503 });
  }
}
