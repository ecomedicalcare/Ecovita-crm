
import { uno } from '@/lib/pg';
import { limpiarFallos, sumarFallo } from './bloqueo';
import { avisarRespaldo, gastarCodigo } from './codigo2fa';
import { guardarConfianza } from './confianza';
import { MAX_INTENTOS_2FA, gastar, intentosDe, leerPendiente, sumarIntento } from './pendiente2fa';
import { politica } from './politica';
import { registrarIntentoFallido, retardoFallo, type Peticion } from './registro';

/**
 * Segundo paso del login = verificar-2fa.php: 5 minutos, 5 intentos por acceso pendiente, cada código incorrecto
 * suma a la cuenta (y la bloquea igual que la contraseña), código de la app o de respaldo (XXXX-XXXX, un solo uso,
 * con aviso por correo) y «confiar en este dispositivo N días». Las salidas al login llevan su código de mensaje.
 */
export type Resultado2fa =
  | { ok: true; uid: number; via: string; cookieConfianza: string | null }
  | { ok: false; ir: string }
  | { ok: false; error: string; quedan: number };

export async function verificarDosPasos(token: string, codigoCrudo: string, confiar: boolean, p: Peticion): Promise<Resultado2fa> {
  const pend = await leerPendiente(token);
  if (!pend) return { ok: false, ir: '/login?error=2fa_expirado' };

  if ((await sumarIntento(pend)) > MAX_INTENTOS_2FA) {
    await gastar(pend);
    return { ok: false, ir: '/login?error=demasiados_intentos_2fa' };
  }

  const u = await uno<{
    id: number; username: string; is_active: number; intentos_fallidos: number; bloqueado_hasta: Date | null;
    two_factor_secret: string | null; two_factor_backup_codes: string | null;
  }>(
    `SELECT id, usuario AS username, activo::int AS is_active, intentos_fallidos, bloqueado_hasta, dosfa_secreto AS two_factor_secret,
            dosfa_respaldo::text AS two_factor_backup_codes FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL`,
    { uid: pend.uid },
  );
  if (!u || Number(u.is_active) !== 1) {
    await gastar(pend);
    return { ok: false, ir: '/login?error=cuenta_inactiva' };
  }
  if (u.bloqueado_hasta && new Date(u.bloqueado_hasta).getTime() > Date.now()) {
    await gastar(pend);
    return { ok: false, ir: '/login?error=bloqueada' };
  }

  const usado = await gastarCodigo(pend.uid, u.two_factor_secret, u.two_factor_backup_codes, codigoCrudo);
  if (usado) {
    await gastar(pend);
    await limpiarFallos(pend.uid);
    const cookieConfianza = confiar && (await politica()).confianzaDias > 0 ? await guardarConfianza(pend.uid, p) : null;
    if (usado === 'respaldo') await avisarRespaldo(pend.uid, p);
    return { ok: true, uid: pend.uid, via: `${pend.via} + 2FA`, cookieConfianza };
  }

  await registrarIntentoFallido(pend.uid, u.username, '2fa_incorrecto', p);
  if (await sumarFallo(pend.uid, Number(u.intentos_fallidos ?? 0), p)) {
    await gastar(pend);
    return { ok: false, ir: '/login?error=bloqueada' };
  }
  await retardoFallo(p.ip);
  const quedan = MAX_INTENTOS_2FA - (await intentosDe(pend));
  return {
    ok: false,
    error: `Código incorrecto. Revisa que la hora de tu teléfono sea automática.${quedan > 0 ? ` Te quedan ${quedan} intento(s).` : ''}`,
    quedan: Math.max(0, quedan),
  };
}
