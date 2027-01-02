import type { PasosObligatorios } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { dosPasosDe } from './delicados';
import { politica } from './politica';

/**
 * Pasos obligatorios al entrar = la parte final de completarSesionUsuario de auth.php:
 * · contraseña «temporal» (requiere_cambio_password) o «vencida» (más vieja que password_expiry_days);
 * · el rol exige la verificación en dos pasos (seg_2fa_obligatorio), la cuenta no la tiene y ya pasaron sus 7 días;
 * · todo usuario elige la empresa al entrar (acceso/empresa.ts; lo pide la web una vez por sesión; Carlos, 7-dic-2026,
 * camino al multiempresa SaaS).
 * Se recalculan en cada renovación de la sesión, así un «pídele una contraseña nueva» llega a quien ya está conectado.
 */
export async function pasosDe(uid: number, familia?: string): Promise<PasosObligatorios> {
  const pol = await politica();
  const u = await uno<{ rol: string; cpw: number; last_password_change: Date | null }>(
    'SELECT rol, requiere_cambio_password::int AS cpw, password_cambiado_en AS last_password_change FROM seguridad.usuarios WHERE id = :uid',
    { uid },
  );
  if (!u) return { cambiarPassword: null, configurar2fa: false };
  let cambiarPassword: PasosObligatorios['cambiarPassword'] = null;
  if (Number(u.cpw) === 1) cambiarPassword = 'temporal';
  else if (pol.pwdVenceDias > 0 && u.last_password_change && new Date(u.last_password_change).getTime() < Date.now() - pol.pwdVenceDias * 86400_000) {
    cambiarPassword = 'vencida';
  }
  const dosPasos = await dosPasosDe(uid, familia);
  return { cambiarPassword, configurar2fa: dosPasos.estado === 'activar' && !!dosPasos.alEntrar, elegirEmpresa: true, dosPasos };
}

/** Ruta a la que hay que ir después de entrar (login_destino). */
export function destinoDe(p: PasosObligatorios): string {
  if (p.cambiarPassword) return '/cambiar-contrasena';
  if (p.configurar2fa) return '/perfil?configurar_2fa=1#security';
  return '/';
}
