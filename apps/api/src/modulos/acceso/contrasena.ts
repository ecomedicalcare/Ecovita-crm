import { ej, uno } from '@/lib/pg';
import { hashPassword } from '@/lib/auth/password';
import { invalidarTokens } from './tokens';
import { olvidarEstado } from '@/lib/auth/estado';

/**
 * Guarda una contraseña nueva y deja la cuenta limpia = seg_guardar_password() + seg_cerrar_sesiones():
 * fecha de cambio, sin bloqueo, sin «cambio obligatorio», enlaces de recuperación anulados y, si se pide, TODAS las
 * sesiones cerradas (seguridad.sesiones, salvo la familia actual) y los
 * dispositivos de confianza olvidados.
 */
export async function guardarPassword(uid: number, pwd: string, cerrarSesiones: boolean, mantenerFamilia?: string): Promise<boolean> {
  try {
    await ej(
      'UPDATE seguridad.usuarios SET password_hash = :h, password_cambiado_en = now(), requiere_cambio_password = false, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = :uid',
      { h: await hashPassword(pwd), uid },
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
      await ej(sql, r);
    } catch {
      /* tabla ausente */
    }
  };
  await q(
    `UPDATE seguridad.sesiones SET revocado_en = now() WHERE usuario_id = :uid AND revocado_en IS NULL${mantenerFamilia ? ' AND familia <> :fam::uuid' : ''}`,
    mantenerFamilia ? { uid, fam: mantenerFamilia } : { uid },
  );
  olvidarEstado(uid);
  if (olvidarDispositivos) await q('DELETE FROM seguridad.dispositivos_confianza WHERE usuario_id = :uid', { uid });
}

/** Datos de la cuenta para validar la contraseña nueva. */
export async function cuentaDe(uid: number) {
  const u = await uno<{ username: string; email: string; nombre_completo: string | null; password: string; intentos_fallidos: number }>(
    'SELECT usuario AS username, email, nombre AS nombre_completo, password_hash AS password, intentos_fallidos FROM seguridad.usuarios WHERE id = :uid',
    { uid },
  );
  return u ?? null;
}
