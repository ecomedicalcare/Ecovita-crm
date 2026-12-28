import { createHash, randomBytes } from 'node:crypto';
import { ej, uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { avisarUsuario, enviarCorreo, urlApp } from './correo';
import { cuentaDe, guardarPassword } from './contrasena';
import { validarPassword } from './password';
import { normalizarUsuario } from './fantasma';
import { politica } from './politica';
import { redFrenada, segLog, type Peticion } from './registro';
import { buscarToken, consumirToken, conteoTokens, crearToken } from './tokens';

/**
 * recuperar-contrasena.php + restablecer-contrasena.php + enviarEnlaceRestablecer:
 * · Pedir enlace: respuesta SIEMPRE igual (no revela si la cuenta existe); 3 por cuenta y 10 por red cada hora;
 * reCAPTCHA solo si está configurado (como en el CRM, aquí no se usa Turnstile).
 * · Restablecer: enlace de un solo uso (reset o invitación), reglas de contraseña, cierra todas las sesiones.
 */
export const GENERICO = {
  success: true as const,
  ocultar: true,
  mensaje: 'Si los datos corresponden a una cuenta activa, te enviamos un enlace para restablecer la contraseña. Revisa tu correo (y la carpeta de spam).',
};

export async function recaptchaValido(token: string, ip: string): Promise<boolean> {
  const e = env();
  if (!e.RECAPTCHA_SITE_KEY || !e.RECAPTCHA_SECRET_KEY) return true;
  try {
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: e.RECAPTCHA_SECRET_KEY, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    return !!((await r.json()) as { success?: boolean }).success;
  } catch {
    return false;
  }
}

export async function enviarEnlace(uid: number, porAdmin: boolean, ip: string) {
  const u = await cuentaDe(uid);
  if (!u) return false;
  const min = (await politica()).resetMinutos;
  const vence = porAdmin ? Math.max(min, 120) : min;
  const tok = await crearToken(uid, 'reset', vence, ip);
  if (!tok) return false;
  return enviarCorreo(u.email, u.nombre_completo ?? '', 'Restablece tu contraseña', 'Restablecer contraseña', [
    porAdmin ? 'Un administrador del sistema solicitó que restablezcas tu contraseña.' : 'Recibimos una solicitud para restablecer la contraseña de tu cuenta.',
    `Usa el botón para elegir una contraseña nueva. El enlace es personal, funciona una sola vez y vence en ${vence} minutos.`,
  ], { texto: 'Elegir contraseña nueva', url: urlApp(`restablecer-contrasena?t=${tok}`) }, 'Si no esperabas este correo, ignóralo: tu contraseña actual sigue funcionando.');
}

export async function pedirEnlace(dato: string, captcha: string, p: Peticion) {
  if (!(await recaptchaValido(captcha, p.ip))) return { success: false, error: 'Marca «No soy un robot» e inténtalo de nuevo.' };
  const d = normalizarUsuario(dato);
  if (!d || [...d].length > 190) return { success: false, error: 'Escribe tu usuario o tu correo.' };
  if ((await conteoTokens('reset', { ip: p.ip }, 60)) >= 10 || (await redFrenada(p.ip))) {
    return { success: false, error: 'Se hicieron demasiadas solicitudes desde esta red. Inténtalo dentro de una hora.' };
  }
  // SEG-L-005 (auditoría 27-dic-2026): enviar el correo tarda 0,4–0,9 s y el «no existe» respondía en 20–60 ms, así que
  // el tiempo delataba qué usuarios existen. Ahora todo se hace detrás y la respuesta sale siempre a los 300–900 ms.
  void atenderPedido(d, p).catch((e) => console.error('[recuperar] no se pudo atender el pedido', e instanceof Error ? e.message : e));
  await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 600)));
  return GENERICO;
}

/** Lo que se hace con un pedido de «Recuperar contraseña», sin que la respuesta lo espere. */
async function atenderPedido(d: string, p: Peticion) {
  const u = await uno<{ id: number; is_active: number }>(
    'SELECT id, activo::int AS is_active FROM seguridad.usuarios WHERE (lower(usuario) = lower(:d) OR lower(email) = lower(:d)) AND deleted_at IS NULL LIMIT 1',
    { d },
  );
  if (u && Number(u.is_active) === 1 && (await conteoTokens('reset', { uid: u.id }, 60)) < 3) {
    await enviarEnlace(u.id, false, p.ip);
    await segLog('pedir_reset', 'Pidió un enlace para restablecer la contraseña', u.id, p);
  } else {
    if (u) await segLog('pedir_reset_rechazado', 'Pedido de restablecimiento no enviado (cuenta inactiva o límite por hora)', u.id, p);
    else {
      try { // se registra para el freno por red, sin usuario
        await ej(
          "INSERT INTO seguridad.tokens (usuario_id, tipo, token_hash, expira_en, usado_en, ip_solicitud) VALUES (NULL, 'reset', :h, now(), now(), :ip)",
          { h: createHash('sha256').update(randomBytes(16)).digest('hex'), ip: p.ip },
        );
      } catch {
        /* nada */
      }
    }
  }
}

/** Datos para dibujar «Elige una contraseña nueva» / «Activa tu cuenta» (o null si el enlace no sirve). */
export async function datosEnlace(t: string, invitacion: boolean) {
  const tok = await buscarToken(t, invitacion ? 'invitacion' : 'reset');
  if (!tok) return null;
  return { username: tok.username, email: tok.email, nombre: (tok.nombre_completo ?? '').trim() || tok.username };
}

export async function restablecer(t: string, invitacion: boolean, pwd: string, pwd2: string, p: Peticion) {
  const tok = await buscarToken(t, invitacion ? 'invitacion' : 'reset');
  if (!tok) return { success: false, error: 'El enlace ya no es válido (venció o ya se usó). Pide uno nuevo.' };
  if (pwd !== pwd2) return { success: false, error: 'Las contraseñas no coinciden.' };
  const err = await validarPassword(pwd, await politica(), {
    username: tok.username, email: tok.email, nombre: tok.nombre_completo ?? '', hashActual: invitacion ? '' : tok.password,
  });
  if (err.length) return { success: false, error: err.join(' ') };
  if (!(await consumirToken(tok.token_id))) return { success: false, error: 'El enlace ya se usó. Pide uno nuevo.' };
  if (!(await guardarPassword(tok.id, pwd, true))) return { success: false, error: 'No se pudo guardar la contraseña. Inténtalo de nuevo.' };
  if (invitacion) { // quien abre la invitación demuestra que el correo es suyo
    try {
      await ej('UPDATE seguridad.usuarios SET email_verificado_en = coalesce(email_verificado_en, now()) WHERE id = :uid', { uid: tok.id });
    } catch {
      /* columna ausente */
    }
    await segLog('activar_cuenta', 'Activó su cuenta eligiendo su contraseña (invitación)', tok.id, p);
  } else {
    await segLog('restablecer_password', 'Restableció su contraseña con el enlace del correo; se cerraron todas sus sesiones', tok.id, p);
    await avisarUsuario(tok.id, 'Tu contraseña fue cambiada', 'Contraseña actualizada', [
      'La contraseña de tu cuenta se cambió con un enlace de recuperación. Por seguridad cerramos todas tus sesiones abiertas.',
    ], p);
  }
  return { success: true, ir: '/login?ok=clave_actualizada', boton: 'Contraseña guardada' };
}
