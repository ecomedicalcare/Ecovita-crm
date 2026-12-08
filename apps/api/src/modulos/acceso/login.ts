import { ej, uno } from '@/lib/pg';
import { hashPassword, hashRelleno, necesitaRehash, verificarPassword } from '@/lib/auth/password';
import { limpiarFallos, minutosRestantes, sumarFallo } from './bloqueo';
import { esDeConfianza } from './confianza';
import { avisarSiEsNuevo } from './dispositivoNuevo';
import { avisoBloqueado, avisoBloqueoNuevo, fallarFantasma, normalizarUsuario } from './fantasma';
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
  const usuario = normalizarUsuario(usuarioCrudo);
  if (await redFrenada(p.ip)) {
    await registrarIntentoFallido(null, usuario, 'red_frenada', p);
    return { success: false, codigo: 'red_frenada', error: 'Demasiados intentos fallidos desde esta red. Espera 15 minutos e inténtalo de nuevo.' };
  }

  // Sin distinguir mayúsculas (como el COLLATE del MySQL); los usuarios en la papelera no existen para el acceso
  const u = await uno<Fila>(
    `SELECT id, password_hash AS password, activo::int AS is_active, intentos_fallidos, bloqueado_hasta, dosfa_activo::int AS two_factor_enabled,
            origen, email_verificado_en, aprobado_en
       FROM seguridad.usuarios WHERE (lower(usuario) = lower(:u) OR lower(email) = lower(:u)) AND deleted_at IS NULL LIMIT 1`,
    { u: usuario },
  );

  if (!u) {
    await verificarPassword(password, await hashRelleno()); // mismo tiempo de respuesta que un usuario real
    await registrarIntentoFallido(null, usuario, 'usuario_no_existe', p);
    const f = await fallarFantasma(usuario);
    if (f && !f.recien) return { success: false, codigo: f.codigo, error: f.error };
    await retardoFallo(p.ip);
    return f ? { success: false, codigo: f.codigo, error: f.error } : GENERICO;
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
    return { success: false, codigo: 'bloqueada', error: avisoBloqueado(min) };
  }

  if (!(await verificarPassword(password, u.password))) {
    await registrarIntentoFallido(uid, usuario, 'password_incorrecta', p);
    const bloqueo = await sumarFallo(uid, Number(u.intentos_fallidos ?? 0), p);
    await retardoFallo(p.ip);
    if (bloqueo) {
      const min = Math.max(1, Math.round((await politica()).bloqueoSeg / 60));
      return { success: false, codigo: 'bloqueada', error: avisoBloqueoNuevo(min) };
    }
    return GENERICO;
  }

  // Contraseña correcta ─────────────────────────────────────
  if (Number(u.is_active) !== 1) {
    await registrarIntentoFallido(uid, usuario, 'cuenta_inactiva', p);
    return { success: false, ...estadoInactivo(u) };
  }

  if (necesitaRehash(u.password)) {
    await ej('UPDATE seguridad.usuarios SET password_hash = :h WHERE id = :uid', { h: await hashPassword(password), uid });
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
    await ej('UPDATE seguridad.usuarios SET ultimo_acceso = now(), ip_ultimo_acceso = :ip WHERE id = :uid', { ip: p.ip, uid });
  } catch {
    /* columnas ausentes: no impide entrar */
  }
  await segLog('login', `Inició sesión con ${via}`, uid, p);
  void avisarSiEsNuevo(uid, p); // el correo no demora la entrada
}
