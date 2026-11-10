import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { hashPassword } from '@/lib/auth/password';
import { invalidarTokens } from './tokens';

/**
 * Guarda una contraseña nueva y deja la cuenta limpia = seg_guardar_password() + seg_cerrar_sesiones():
 * fecha de cambio, sin bloqueo, sin «cambio obligatorio», enlaces de recuperación anulados y, si se pide, TODAS las
 * sesiones cerradas (las del CRM en sesiones_activas y las de Ecovita en jwt_sesiones, salvo la familia actual) y los
 * dispositivos de confianza olvidados.
 */
export async function guardarPassword(uid: number, pwd: string, cerrarSesiones: boolean, mantenerFamilia?: string): Promise<boolean> {
  try {
    await sequelize().query(
      'UPDATE admin_users SET password = :h, last_password_change = NOW(), requiere_cambio_password = 0, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = :uid',
      { replacements: { h: await hashPassword(pwd), uid } },
    );
  } catch (e) {
    console.error('[contraseña]', (e as Error).message);
    return false;
  }
  await invalidarTokens(uid, 'reset');
  if (cerrarSesiones) await cerrarSesionesDe(uid, mantenerFamilia, true);
  return true;
}

export async function cerrarSesionesDe(uid: number, mantenerFamilia?: string, olvidarDispositivos = false) {
  const q = async (sql: string, r: Record<string, unknown>) => {
    try {
      await sequelize().query(sql, { replacements: r });
    } catch {
      /* tabla ausente */
    }
  };
  // Sesiones del CRM PHP: con la contraseña cambiada no debe quedar ninguna abierta (allá no hay «la actual»)
  await q('DELETE FROM sesiones_activas WHERE admin_user_id = :uid', { uid });
  await q(
    `UPDATE jwt_sesiones SET revocado_en = NOW() WHERE admin_user_id = :uid AND revocado_en IS NULL${mantenerFamilia ? ' AND familia <> :fam' : ''}`,
    { uid, fam: mantenerFamilia ?? '' },
  );
  if (olvidarDispositivos) await q('DELETE FROM dispositivos_confianza WHERE admin_user_id = :uid', { uid });
}

/** Datos de la cuenta para validar la contraseña nueva. */
export async function cuentaDe(uid: number) {
  const [u] = await sequelize().query<{ username: string; email: string; nombre_completo: string | null; password: string; intentos_fallidos: number }>(
    'SELECT username, email, nombre_completo, password, intentos_fallidos FROM admin_users WHERE id = :uid',
    { type: QueryTypes.SELECT, replacements: { uid } },
  );
  return u ?? null;
}
