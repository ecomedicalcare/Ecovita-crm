import { verificarPassword } from '@/lib/auth/password';
import { sumarFallo } from '../acceso/bloqueo';
import { cerrarSesionesDe, cuentaDe } from '../acceso/contrasena';
import { registrarIntentoFallido, retardoFallo, type MotivoFallo, type Peticion } from '../acceso/registro';

/**
 * pf_verificar_actual de perfil.php: comprueba TU contraseña antes de una acción sensible. Cada fallo cuenta igual que
 * en el login; al llegar al máximo la cuenta se bloquea, se cierran sus sesiones y hay que volver al login.
 */
export type Verificacion = 'ok' | 'mal' | 'bloqueada';

export async function verificarActual(uid: number, pwd: string, p: Peticion): Promise<Verificacion> {
  const u = await cuentaDe(uid);
  if (u && pwd !== '' && (await verificarPassword(pwd, u.password))) return 'ok';
  return sumar(uid, u, 'password_incorrecta', p);
}

/** Un código de dos pasos equivocado después de la contraseña buena: cuenta igual. */
export const codigoFallido = async (uid: number, p: Peticion) => sumar(uid, await cuentaDe(uid), '2fa_incorrecto', p);

async function sumar(uid: number, u: Awaited<ReturnType<typeof cuentaDe>>, motivo: MotivoFallo, p: Peticion): Promise<Exclude<Verificacion, 'ok'>> {
  await registrarIntentoFallido(uid, u?.username ?? '', motivo, p);
  await retardoFallo(p.ip);
  if (u && (await sumarFallo(uid, Number(u.intentos_fallidos ?? 0), p))) {
    await cerrarSesionesDe(uid);
    return 'bloqueada';
  }
  return 'mal';
}

/** Respuesta cuando la contraseña falló: mensaje o, si se bloqueó, salida al login. */
export const fallo = (v: Exclude<Verificacion, 'ok'>, mensaje: string) =>
  v === 'bloqueada'
    ? { success: false as const, error: 'Tu cuenta se bloqueó por varios intentos fallidos.', ir: '/login?error=bloqueada' }
    : { success: false as const, error: mensaje };
