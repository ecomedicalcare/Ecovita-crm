import { QueryTypes } from 'sequelize';
import type { PasosObligatorios } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { opcionales } from './columnas';
import { dosFaRequerido, politica } from './politica';

/**
 * Pasos obligatorios al entrar = la parte final de completarSesionUsuario() de auth.php:
 *   · contraseña «temporal» (requiere_cambio_password) o «vencida» (más vieja que password_expiry_days);
 *   · el rol exige la verificación en dos pasos (seg_2fa_obligatorio) y la cuenta no la tiene.
 * Se recalculan en cada renovación de la sesión, así un «pídele una contraseña nueva» llega a quien ya está conectado.
 */
export async function pasosDe(uid: number): Promise<PasosObligatorios> {
  const pol = await politica();
  const extra = await opcionales(['last_password_change']);
  const [u] = await sequelize().query<{ rol: string; cpw: number; dosfa: number; last_password_change: Date | null }>(
    `SELECT rol, requiere_cambio_password AS cpw, two_factor_enabled AS dosfa, ${extra} FROM admin_users WHERE id = :uid`,
    { type: QueryTypes.SELECT, replacements: { uid } },
  );
  if (!u) return { cambiarPassword: null, configurar2fa: false };
  let cambiarPassword: PasosObligatorios['cambiarPassword'] = null;
  if (Number(u.cpw) === 1) cambiarPassword = 'temporal';
  else if (pol.pwdVenceDias > 0 && u.last_password_change && new Date(u.last_password_change).getTime() < Date.now() - pol.pwdVenceDias * 86400_000) {
    cambiarPassword = 'vencida';
  }
  return { cambiarPassword, configurar2fa: dosFaRequerido(pol, u.rol) && Number(u.dosfa) !== 1 };
}

/** Ruta a la que hay que ir después de entrar (login_destino). */
export function destinoDe(p: PasosObligatorios): string {
  if (p.cambiarPassword) return '/cambiar-contrasena';
  if (p.configurar2fa) return '/perfil?configurar_2fa=1#security';
  return '/';
}
