import { ej, num } from '@/lib/pg';
import { avisarUsuario } from './correo';
import { politica } from './politica';
import { segLog, type Peticion } from './registro';

/**
 * Suma un fallo a la cuenta y la bloquea al llegar al máximo de la política = auth_sumar_fallo() de auth.php:
 * mismo contador (seguridad.usuarios.intentos_fallidos / bloqueado_hasta), anota «cuenta_bloqueada» y
 * avisa al usuario por correo como mucho una vez por hora. Devuelve true si la cuenta quedó bloqueada con este fallo.
 */
export async function sumarFallo(uid: number, intentosActuales: number, p: Peticion): Promise<boolean> {
  const pol = await politica();
  const intentos = intentosActuales + 1;
  const bloquear = intentos >= pol.maxIntentos;
  await ej(
    `UPDATE seguridad.usuarios SET intentos_fallidos = :intentos, bloqueado_hasta = ${bloquear ? 'now() + make_interval(secs => :seg)' : 'NULL'} WHERE id = :uid`,
    bloquear ? { intentos, seg: pol.bloqueoSeg, uid } : { intentos, uid },
  );
  if (!bloquear) return false;

  let yaAvisado = 0;
  try {
    yaAvisado = await num(
      "SELECT count(*) FROM sistema.auditoria WHERE usuario_id = :uid AND accion = 'cuenta_bloqueada' AND creado_en > now() - interval '1 hour'",
      { uid },
    );
  } catch {
    /* sin tabla: se avisa */
  }
  await segLog('cuenta_bloqueada', `Cuenta bloqueada ${pol.bloqueoSeg} s tras ${intentos} intentos fallidos`, uid, p);
  if (!yaAvisado) {
    await avisarUsuario(uid, 'Bloqueamos temporalmente tu cuenta', 'Cuenta bloqueada por seguridad', [
      `Detectamos varios intentos fallidos de inicio de sesión en tu cuenta y la bloqueamos durante ${Math.max(1, Math.round(pol.bloqueoSeg / 60))} minutos.`,
      'Si fuiste tú, espera ese tiempo o usa «¿Olvidaste tu contraseña?» en la pantalla de inicio.',
    ], p);
  }
  return true;
}

/** Minutos que faltan para que termine el bloqueo (auth_minutos_restantes). */
export const minutosRestantes = (hasta: Date | null) => (hasta ? Math.max(1, Math.ceil((hasta.getTime() - Date.now()) / 60000)) : 0);

/** Limpia el contador de la cuenta (contraseña o código correctos). */
export const limpiarFallos = (uid: number) =>
  ej('UPDATE seguridad.usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = :uid', { uid });
