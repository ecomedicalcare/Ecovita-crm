import { ej, num, uno } from '@/lib/pg';
import { avisarUsuario } from './correo';
import { politica } from './politica';
import { segLog, type Peticion } from './registro';

/** Fallos que cuentan: los de un bloqueo que ya venció, no. */
const PREVIOS = '(CASE WHEN bloqueado_hasta <= now() THEN 0 ELSE intentos_fallidos END)';

/**
 * Suma un fallo a la cuenta y la bloquea al llegar al máximo de la política = auth_sumar_fallo de auth.php:
 * mismo contador (seguridad.usuarios.intentos_fallidos / bloqueado_hasta), anota «cuenta_bloqueada» y
 * avisa al usuario por correo como mucho una vez por hora. Devuelve true si la cuenta quedó bloqueada con este fallo.
 */
export async function sumarFallo(uid: number, _intentosLeidos: number, p: Peticion): Promise<boolean> {
  const pol = await politica();
  // Seguridad S1 (8-dic-2026): se suma en la base, no a partir de lo leído antes. Con lectura + escritura, 50 intentos en
  // paralelo leían el mismo contador y escribían todos «1»: el bloqueo nunca llegaba.
  // Auditoría de seguridad (1-ene-2027): al vencer un bloqueo se cuenta desde cero.
  const f = await uno<{ intentos: number }>(
    `UPDATE seguridad.usuarios SET intentos_fallidos = ${PREVIOS} + 1,
            bloqueado_hasta = CASE WHEN ${PREVIOS} + 1 >= :max THEN now() + make_interval(secs => :seg) ELSE NULL END
      WHERE id = :uid RETURNING intentos_fallidos AS intentos`,
    { max: pol.maxIntentos, seg: pol.bloqueoSeg, uid },
  );
  const intentos = Number(f?.intentos ?? 0);
  const bloquear = intentos >= pol.maxIntentos;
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
