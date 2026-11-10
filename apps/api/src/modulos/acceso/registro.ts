import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { politica } from './politica';

/**
 * Rastro de seguridad del acceso, en las MISMAS tablas del CRM:
 *   · login_intentos_fallidos (registrarIntentoFallido de auth.php) → también alimenta el freno por red.
 *   · activity_logs con módulo «seguridad» (seg_log de auth_seguridad.php).
 * Nunca interrumpen el login: si una tabla falta, se anota en el log del servidor y se sigue.
 */
export interface Peticion {
  ip: string;
  ua: string;
}

export type MotivoFallo = 'usuario_no_existe' | 'cuenta_bloqueada' | 'password_incorrecta' | 'cuenta_inactiva' | 'red_frenada' | '2fa_incorrecto';

export async function registrarIntentoFallido(uid: number | null, usuario: string, motivo: MotivoFallo, p: Peticion) {
  try {
    await sequelize().query(
      'INSERT INTO login_intentos_fallidos (admin_user_id, usuario_intentado, ip_address, user_agent, motivo) VALUES (:uid, :usuario, :ip, :ua, :motivo)',
      { replacements: { uid, usuario: usuario.slice(0, 150), ip: p.ip, ua: p.ua.slice(0, 500), motivo } },
    );
  } catch (e) {
    console.error('[seguridad] No se pudo registrar el intento fallido', (e as Error).message);
  }
}

export async function segLog(accion: string, descripcion: string, uid: number | null, p: Peticion) {
  try {
    await sequelize().query(
      "INSERT INTO activity_logs (admin_user_id, accion, modulo, descripcion, ip_address, user_agent) VALUES (:uid, :accion, 'seguridad', :desc, :ip, :ua)",
      { replacements: { uid: uid ?? 0, accion, desc: descripcion.slice(0, 1000), ip: p.ip, ua: p.ua.slice(0, 500) } },
    );
  } catch {
    console.error(`[seguridad] ${accion}: ${descripcion}`);
  }
}

/** Fallos de inicio de sesión desde esta red en los últimos `min` minutos (seg_ip_fallos). */
export async function fallosDeRed(ip: string, min = 15): Promise<number> {
  try {
    const [f] = await sequelize().query<{ n: number | string }>(
      'SELECT COUNT(*) AS n FROM login_intentos_fallidos WHERE ip_address = :ip AND fecha_intento >= DATE_SUB(NOW(), INTERVAL :min MINUTE)',
      { type: QueryTypes.SELECT, replacements: { ip, min } },
    );
    return Number(f?.n ?? 0);
  } catch {
    return 0;
  }
}

/** ¿Esta red está frenada por demasiados fallos? (seg_ip_frenada) */
export const redFrenada = async (ip: string) => (await fallosDeRed(ip, 15)) >= (await politica()).ipMaxIntentos;

/** Espera creciente tras cada fallo: 250 ms + 150 ms por fallo reciente (máx. 6) — seg_retardo_fallo. */
export async function retardoFallo(ip: string) {
  const n = Math.min(6, await fallosDeRed(ip, 15));
  await new Promise((r) => setTimeout(r, 250 + n * 150));
}
