import { verificarPassword } from '@/lib/auth/password';
import { sumarFallo } from './bloqueo';
import { avisarUsuario } from './correo';
import { cerrarSesionesDe, cuentaDe, guardarPassword } from './contrasena';
import { pasosDe } from './pasos';
import { validarPassword } from './password';
import { politica } from './politica';
import { registrarIntentoFallido, retardoFallo, segLog, type Peticion } from './registro';

/**
 * Cambio obligatorio de contraseña (temporal o vencida) = cambiar-contrasena.php: pide la actual (cada fallo cuenta
 * como en el login y, al bloquearse la cuenta, se cierran sus sesiones), reglas de contraseña nueva, cierra las demás
 * sesiones (la de este dispositivo sigue) y avisa por correo.
 */
export type ResultadoCambio = { success: true; ir?: string; boton: string; renovar: boolean } | { success: false; error: string };

export async function cambiarObligatoria(uid: number, actual: string, pwd: string, pwd2: string, familia: string | undefined, p: Peticion): Promise<ResultadoCambio> {
  const pasos = await pasosDe(uid);
  if (!pasos.cambiarPassword) return { success: true, ir: '/', boton: 'Listo', renovar: true };
  const u = await cuentaDe(uid);
  if (!u || !(await verificarPassword(actual, u.password))) {
    await registrarIntentoFallido(uid, u?.username ?? '', 'password_incorrecta', p);
    await retardoFallo(p.ip);
    if (u && (await sumarFallo(uid, Number(u.intentos_fallidos ?? 0), p))) {
      await cerrarSesionesDe(uid);
      return { success: true, ir: '/login?error=bloqueada', boton: 'Cuenta bloqueada', renovar: false };
    }
    return { success: false, error: 'La contraseña actual no es correcta.' };
  }
  if (pwd !== pwd2) return { success: false, error: 'Las contraseñas nuevas no coinciden.' };
  const err = await validarPassword(pwd, await politica(), { username: u.username, email: u.email, nombre: u.nombre_completo ?? '', hashActual: u.password });
  if (err.length) return { success: false, error: err.join(' ') };
  if (!(await guardarPassword(uid, pwd, true, familia))) return { success: false, error: 'No se pudo guardar. Inténtalo de nuevo.' };
  await segLog('cambiar_password', `Cambió su contraseña (${pasos.cambiarPassword === 'vencida' ? 'vencida' : 'temporal'})`, uid, p);
  await avisarUsuario(uid, 'Tu contraseña fue cambiada', 'Contraseña actualizada', ['Se cambió la contraseña de tu cuenta y se cerraron tus otras sesiones.'], p);
  return { success: true, boton: 'Listo, entrando…', renovar: true };
}
