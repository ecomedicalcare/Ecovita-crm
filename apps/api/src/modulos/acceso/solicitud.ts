import { num, uno } from '@/lib/pg';
import { hashPassword } from '@/lib/auth/password';
import { enviarCorreo, urlApp } from './correo';
import { validarPassword } from './password';
import { politica } from './politica';
import { segLog, type Peticion } from './registro';
import { crearToken, segundosDesdeFormulario } from './tokens';

/**
 * «Solicitar acceso» = login_registrar de login.php: crea la cuenta INACTIVA (rol visor, origen «registro»), pide
 * confirmar el correo (enlace de 24 h) y queda pendiente hasta que el superadministrador la apruebe.
 * Campo trampa + tiempo mínimo; máximo 3 solicitudes por red por hora; nunca dice si un correo ya tiene cuenta
 * (avisa al dueño del correo, como mucho una vez al día).
 */
export interface DatosSolicitud {
  nombre?: string;
  email?: string;
  usuario?: string;
  password?: string;
  password2?: string;
  nota?: string;
  sitio_web?: string;
  form?: string;
}
type Res = { success: true; mensaje: string } | { success: false; error: string };

const contar = async (sql: string, r: Record<string, unknown>) => {
  try {
    return await num(sql, r);
  } catch {
    return 0;
  }
};

export async function solicitarAcceso(d: DatosSolicitud, p: Peticion): Promise<Res> {
  const pol = await politica();
  if (!pol.registroPublico) return { success: false, error: 'El registro está desactivado. Pide al administrador que te invite.' };
  // Campo trampa (los robots lo llenan) y tiempo mínimo en el formulario: se responde «bien» sin hacer nada
  if ((d.sitio_web ?? '').trim() !== '' || (await segundosDesdeFormulario(d.form ?? '')) < 3) {
    return { success: true, mensaje: 'Revisa tu correo para confirmar tu solicitud.' };
  }
  let n = await contar("SELECT count(*) FROM seguridad.usuarios WHERE registro_ip = :ip AND creado_en >= now() - interval '1 hour'", { ip: p.ip });
  n += await contar("SELECT count(*) FROM sistema.auditoria WHERE accion = 'registro_duplicado' AND ip = :ip AND creado_en >= now() - interval '1 hour'", { ip: p.ip });
  if (n >= 3) return { success: false, error: 'Se enviaron demasiadas solicitudes desde esta red. Inténtalo más tarde.' };

  const nombre = (d.nombre ?? '').replace(/<[^>]*>/g, '').trim();
  const email = (d.email ?? '').trim().toLowerCase();
  const user = (d.usuario ?? '').trim();
  const pwd = d.password ?? '';
  const nota = (d.nota ?? '').replace(/<[^>]*>/g, '').trim().slice(0, 255);
  const err: string[] = [];
  if ([...nombre].length < 3 || [...nombre].length > 120) err.push('Escribe tu nombre completo.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) err.push('Escribe un correo válido.');
  if (!/^[a-zA-Z0-9._]{3,40}$/.test(user)) err.push('El usuario debe tener 3 a 40 caracteres: letras, números, punto o guion bajo.');
  if (pwd !== (d.password2 ?? '')) err.push('Las contraseñas no coinciden.');
  err.push(...(await validarPassword(pwd, pol, { username: user, email, nombre })));
  if (err.length) return { success: false, error: [...new Set(err)].join(' ') };

  if (await contar('SELECT count(*) FROM seguridad.usuarios WHERE lower(usuario) = lower(:u)', { u: user })) {
    return { success: false, error: 'Ese nombre de usuario no está disponible; prueba con otro.' };
  }

  const ok: Res = { success: true, mensaje: `Te enviamos un correo a ${email} para confirmar tu dirección. Después, un administrador revisará tu solicitud.` };
  const existe = await uno<{ id: number; nombre: string }>('SELECT id, nombre FROM seguridad.usuarios WHERE lower(email) = :e LIMIT 1', { e: email });
  if (existe) {
    const avisado = await contar("SELECT count(*) FROM sistema.auditoria WHERE accion = 'registro_duplicado' AND usuario_id = :uid AND creado_en >= now() - interval '1 day'", { uid: existe.id });
    if (!avisado) {
      await enviarCorreo(email, existe.nombre ?? '', 'Intento de registro con tu correo', 'Ya tienes una cuenta', [
        'Alguien intentó solicitar acceso a Ecognia usando tu correo, pero ya tienes una cuenta con él.',
        'Si fuiste tú y no recuerdas tu contraseña, usa «¿Olvidaste tu contraseña?» en la pantalla de inicio.',
      ], { texto: 'Recuperar contraseña', url: urlApp('recuperar-contrasena') });
    }
    await segLog('registro_duplicado', 'Intento de registro con un correo existente', existe.id, p);
    return ok;
  }

  let nuevo = 0;
  try {
    const f = await uno<{ id: number }>(
      `INSERT INTO seguridad.usuarios (usuario, email, password_hash, nombre, rol, activo, origen, registro_ip, solicitud_nota, password_cambiado_en)
       VALUES (:user, :email, :hash, :nombre, 'visor', false, 'registro', :ip, :nota, now()) RETURNING id`,
      { user, email, hash: await hashPassword(pwd), nombre, ip: p.ip, nota },
    );
    nuevo = Number(f?.id ?? 0);
  } catch (e) {
    console.error('[registro]', (e as Error).message);
    return { success: false, error: 'No se pudo registrar la solicitud. Inténtalo de nuevo.' };
  }
  const tok = await crearToken(nuevo, 'verificar', 24 * 60, p.ip);
  await enviarCorreo(email, nombre, 'Confirma tu correo', 'Confirma tu solicitud de acceso', [
    `Recibimos tu solicitud de acceso a Ecognia con el usuario «${user}».`,
    'Confirma que este correo es tuyo con el botón (vence en 24 horas). Después, un administrador revisará tu solicitud y te avisaremos.',
  ], { texto: 'Confirmar mi correo', url: urlApp(`verificar-correo?t=${tok ?? ''}`) }, 'Si no solicitaste acceso, ignora este correo.');
  await segLog('registro', `Nueva solicitud de acceso: ${nombre} (${email})`, nuevo, p);
  return ok;
}
