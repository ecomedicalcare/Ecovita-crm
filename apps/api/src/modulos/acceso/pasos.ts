import type { PasosObligatorios } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { dosFaRequerido, politica } from './politica';
import { esPrincipal } from './empresa';

/**
 * Pasos obligatorios al entrar = la parte final de completarSesionUsuario() de auth.php:
 *   · contraseña «temporal» (requiere_cambio_password) o «vencida» (más vieja que password_expiry_days);
 *   · el rol exige la verificación en dos pasos (seg_2fa_obligatorio) y la cuenta no la tiene;
 *   · el usuario principal elige o crea la empresa (acceso/empresa.ts; lo pide la web una vez por sesión).
 * Se recalculan en cada renovación de la sesión, así un «pídele una contraseña nueva» llega a quien ya está conectado.
 */
export async function pasosDe(uid: number): Promise<PasosObligatorios> {
  const pol = await politica();
  const u = await uno<{ rol: string; cpw: number; dosfa: number; last_password_change: Date | null }>(
    'SELECT rol, requiere_cambio_password::int AS cpw, dosfa_activo::int AS dosfa, password_cambiado_en AS last_password_change FROM seguridad.usuarios WHERE id = :uid',
    { uid },
  );
  if (!u) return { cambiarPassword: null, configurar2fa: false };
  let cambiarPassword: PasosObligatorios['cambiarPassword'] = null;
  if (Number(u.cpw) === 1) cambiarPassword = 'temporal';
  else if (pol.pwdVenceDias > 0 && u.last_password_change && new Date(u.last_password_change).getTime() < Date.now() - pol.pwdVenceDias * 86400_000) {
    cambiarPassword = 'vencida';
  }
  return { cambiarPassword, configurar2fa: dosFaRequerido(pol, u.rol) && Number(u.dosfa) !== 1, elegirEmpresa: await esPrincipal(uid) };
}

/** Ruta a la que hay que ir después de entrar (login_destino). */
export function destinoDe(p: PasosObligatorios): string {
  if (p.cambiarPassword) return '/cambiar-contrasena';
  if (p.configurar2fa) return '/perfil?configurar_2fa=1#security';
  return '/';
}
