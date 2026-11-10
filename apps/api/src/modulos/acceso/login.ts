import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { hashPassword, hashRelleno, necesitaRehash, verificarPassword } from '@/lib/auth/password';
import { limpiarFallos, minutosRestantes, sumarFallo } from './bloqueo';
import { opcionales } from './columnas';
import { esDeConfianza } from './confianza';
import { crearPendiente } from './pendiente2fa';
import { politica } from './politica';
import { redFrenada, registrarIntentoFallido, retardoFallo, segLog, type Peticion } from './registro';

/**
 * Inicio de sesión con usuario o correo + contraseña = procesarLogin() de includes/auth.php, regla por regla:
 * freno por red; usuario inexistente con el mismo tiempo de respuesta; bloqueo (salvo desde el dispositivo de
 * confianza con la contraseña correcta); contador compartido con el CRM; cuenta inactiva / pendiente / sin confirmar
 * (solo a quien sabe la contraseña); hash viejo → se rehace; 2FA si la tiene y no es dispositivo de confianza.
 */
export type ResultadoLogin =
  | { success: true; uid: number }
  | { success: false; requiere_2fa: true; pendiente: string; expira: number }
  | { success: false; error: string; codigo: string };

const GENERICO = { success: false as const, error: 'Usuario o contraseña incorrectos.', codigo: 'credenciales' };

interface Fila {
  id: number;
  password: string;
  is_active: number;
  intentos_fallidos: number;
  bloqueado_hasta: Date | null;
  two_factor_enabled: number;
  origen: string | null;
  email_verificado_en: Date | null;
  aprobado_en: Date | null;
}

/** auth_estado_inactivo(): solo se muestra a quien dio la contraseña correcta. */
export function estadoInactivo(u: Pick<Fila, 'origen' | 'email_verificado_en' | 'aprobado_en'>) {
  if (u.origen === 'registro' && !u.email_verificado_en) {
    return { codigo: 'verificar_correo', error: 'Confirma tu correo: te enviamos un enlace al registrarte. Revisa también la carpeta de spam.' };
  }
  if (u.origen === 'registro' && !u.aprobado_en) {
    return { codigo: 'pendiente', error: 'Tu solicitud de acceso está pendiente. Un administrador la revisará y te avisaremos por correo.' };
  }
  return { codigo: 'inactiva', error: 'Tu cuenta está desactivada. Contacta al administrador del sistema.' };
}

export async function procesarLogin(usuarioCrudo: string, password: string, req: Request, p: Peticion): Promise<ResultadoLogin> {
  const usuario = usuarioCrudo.trim();
  if (await redFrenada(p.ip)) {
    await registrarIntentoFallido(null, usuario, 'red_frenada', p);
    return { success: false, codigo: 'red_frenada', error: 'Demasiados intentos fallidos desde esta red. Espera 15 minutos e inténtalo de nuevo.' };
  }

  const extra = await opcionales(['origen', 'email_verificado_en', 'aprobado_en']);
  const [u] = await sequelize().query<Fila>(
    `SELECT id, password, is_active, intentos_fallidos, bloqueado_hasta, two_factor_enabled, ${extra}
       FROM admin_users WHERE (username = :u OR email = :u) LIMIT 1`,
    { type: QueryTypes.SELECT, replacements: { u: usuario } },
  );

  if (!u) {
    await verificarPassword(password, await hashRelleno()); // mismo tiempo de respuesta que un usuario real
    await registrarIntentoFallido(null, usuario, 'usuario_no_existe', p);
    await retardoFallo(p.ip);
    return GENERICO;
  }

  const uid = Number(u.id);
  let bloqueada = !!u.bloqueado_hasta && new Date(u.bloqueado_hasta).getTime() > Date.now();
  // Durante un bloqueo, quien entra desde SU dispositivo de confianza con la contraseña correcta sí puede entrar
  if (bloqueada && (await esDeConfianza(req, uid)) && (await verificarPassword(password, u.password))) {
    bloqueada = false;
    await segLog('bloqueo_omitido', 'Entró durante un bloqueo desde su dispositivo de confianza', uid, p);
  }
  if (bloqueada) {
    await verificarPassword(password, await hashRelleno());
    await registrarIntentoFallido(uid, usuario, 'cuenta_bloqueada', p);
    const min = minutosRestantes(u.bloqueado_hasta ? new Date(u.bloqueado_hasta) : null);
    return { success: false, codigo: 'bloqueada', error: `Por seguridad, el acceso está bloqueado temporalmente. Intenta de nuevo en ${min} minuto(s) o usa «¿Olvidaste tu contraseña?».` };
  }

  if (!(await verificarPassword(password, u.password))) {
    await registrarIntentoFallido(uid, usuario, 'password_incorrecta', p);
    const bloqueo = await sumarFallo(uid, Number(u.intentos_fallidos ?? 0), p);
    await retardoFallo(p.ip);
    if (bloqueo) {
      const min = Math.max(1, Math.round((await politica()).bloqueoSeg / 60));
      return { success: false, codigo: 'bloqueada', error: `Demasiados intentos fallidos. Por seguridad, el acceso queda bloqueado ${min} minutos.` };
    }
    return GENERICO;
  }

  // Contraseña correcta ─────────────────────────────────────
  if (Number(u.is_active) !== 1) {
    await registrarIntentoFallido(uid, usuario, 'cuenta_inactiva', p);
    return { success: false, ...estadoInactivo(u) };
  }

  if (necesitaRehash(u.password)) {
    await sequelize().query('UPDATE admin_users SET password = :h WHERE id = :uid', { replacements: { h: await hashPassword(password), uid } });
  }

  // 2FA: el contador NO se reinicia aquí si falta el código (se reinicia al completar el 2FA)
  if (Number(u.two_factor_enabled) === 1 && !(await esDeConfianza(req, uid))) {
    const { token, expira } = await crearPendiente(uid, 'contraseña');
    return { success: false, requiere_2fa: true, pendiente: token, expira };
  }

  await limpiarFallos(uid);
  return { success: true, uid };
}

/** Lo que completarSesionUsuario() anota al entrar: último acceso, IP y el evento «login». */
export async function anotarEntrada(uid: number, via: string, p: Peticion) {
  try {
    await sequelize().query('UPDATE admin_users SET ultimo_acceso = NOW(), ip_ultimo_acceso = :ip WHERE id = :uid', { replacements: { ip: p.ip, uid } });
  } catch {
    /* columnas ausentes: no impide entrar */
  }
  await segLog('login', `Inició sesión con ${via}`, uid, p);
}
