import mysql from 'mysql2/promise';
import { env } from '@/lib/env';

/**
 * Lectura del MySQL del CRM para la copia: conexiones aparte, en SOLO LECTURA (la sesión se marca READ ONLY: un
 * INSERT/UPDATE por error fallaría) y con las fechas como texto, tal como se guardaron (hora de Santo Domingo).
 */
let pool: mysql.Pool | null = null;
function conexion(): mysql.Pool {
  if (!pool) {
    const e = env();
    if (!e.DB_HOST || !e.DB_NAME || !e.DB_USER) throw new Error('Falta la conexión al MySQL del CRM (DB_HOST, DB_NAME y DB_USER en el .env): solo hace falta para copiar datos desde /migracion.');
    pool = mysql.createPool({ host: e.DB_HOST, port: e.DB_PORT, database: e.DB_NAME, user: e.DB_USER, password: e.DB_PASSWORD, dateStrings: true, connectionLimit: 2, charset: 'utf8mb4' });
    pool.on('connection', (c) => {
      (c as unknown as { query: (s: string) => void }).query('SET SESSION TRANSACTION READ ONLY');
    });
  }
  return pool;
}

export async function hayTablaMy(t: string): Promise<boolean> {
  const [r] = await conexion().query('SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [t]);
  return (r as unknown[]).length > 0;
}
export async function contarMy(t: string): Promise<number> {
  const [r] = await conexion().query(`SELECT COUNT(*) AS n FROM \`${t}\``);
  return Number((r as { n: number }[])[0]?.n ?? 0);
}
/** Página de filas ordenadas por `orden` (una o varias columnas) a partir de `desde` (paginación por llave, sin OFFSET). */
export async function paginaMy(t: string, orden: string, desde: unknown[] | null, n: number): Promise<Record<string, unknown>[]> {
  const cols = orden.split(',').map((c) => `\`${c.trim()}\``).join(', ');
  const [r] = desde === null
    ? await conexion().query(`SELECT * FROM \`${t}\` ORDER BY ${cols} LIMIT ?`, [n])
    : await conexion().query(`SELECT * FROM \`${t}\` WHERE (${cols}) > (${desde.map(() => '?').join(', ')}) ORDER BY ${cols} LIMIT ?`, [...desde, n]);
  return r as Record<string, unknown>[];
}
