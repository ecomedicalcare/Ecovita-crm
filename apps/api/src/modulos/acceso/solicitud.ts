import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { hashPassword } from '@/lib/auth/password';
import { enviarCorreo, urlApp } from './correo';
import { validarPassword } from './password';
import { politica } from './politica';
import { segLog, type Peticion } from './registro';
import { crearToken, segundosDesdeFormulario } from './tokens';

/**
 * «Solicitar acceso» = login_registrar() de login.php: crea la cuenta INACTIVA (rol visor, origen «registro»), pide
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
    const [f] = await sequelize().query<{ n: number | string }>(sql, { type: QueryTypes.SELECT, replacements: r });
    return Number(f?.n ?? 0);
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
  let n = await contar('SELECT COUNT(*) AS n FROM admin_users WHERE registro_ip = :ip AND created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR)', { ip: p.ip });
  n += await contar("SELECT COUNT(*) AS n FROM activity_logs WHERE accion = 'registro_duplicado' AND ip_address = :ip AND fecha_registro >= DATE_SUB(NOW(), INTERVAL 1 HOUR)", { ip: p.ip });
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

  if (await contar('SELECT COUNT(*) AS n FROM admin_users WHERE username = :u', { u: user })) {
    return { success: false, error: 'Ese nombre de usuario no está disponible; prueba con otro.' };
  }

  const ok: Res = { success: true, mensaje: `Te enviamos un correo a ${email} para confirmar tu dirección. Después, un administrador revisará tu solicitud.` };
  const [existe] = await sequelize().query<{ id: number; nombre: string }>('SELECT id, nombre_completo AS nombre FROM admin_users WHERE email = :e LIMIT 1', {
    type: QueryTypes.SELECT,
    replacements: { e: email },
  });
  if (existe) {
    const avisado = await contar("SELECT COUNT(*) AS n FROM activity_logs WHERE accion = 'registro_duplicado' AND admin_user_id = :uid AND fecha_registro >= DATE_SUB(NOW(), INTERVAL 1 DAY)", { uid: existe.id });
    if (!avisado) {
      await enviarCorreo(email, existe.nombre ?? '', 'Intento de registro con tu correo', 'Ya tienes una cuenta', [
        'Alguien intentó solicitar acceso al CRM usando tu correo, pero ya tienes una cuenta con él.',
        'Si fuiste tú y no recuerdas tu contraseña, usa «¿Olvidaste tu contraseña?» en la pantalla de inicio.',
      ], { texto: 'Recuperar contraseña', url: urlApp('recuperar-contrasena') });
    }
    await segLog('registro_duplicado', 'Intento de registro con un correo existente', existe.id, p);
    return ok;
  }

  let nuevo = 0;
  try {
    const [id] = await sequelize().query(
      `INSERT INTO admin_users (username, email, password, nombre_completo, rol, is_active, origen, registro_ip, solicitud_nota, last_password_change)
       VALUES (:user, :email, :hash, :nombre, 'visor', 0, 'registro', :ip, :nota, NOW())`,
      { replacements: { user, email, hash: await hashPassword(pwd), nombre, ip: p.ip, nota } },
    );
    nuevo = Number(id);
  } catch (e) {
    console.error('[registro]', (e as Error).message);
    return { success: false, error: 'No se pudo registrar la solicitud. Inténtalo de nuevo.' };
  }
  const tok = await crearToken(nuevo, 'verificar', 24 * 60, p.ip);
  await enviarCorreo(email, nombre, 'Confirma tu correo', 'Confirma tu solicitud de acceso', [
    `Recibimos tu solicitud de acceso al CRM con el usuario «${user}».`,
    'Confirma que este correo es tuyo con el botón (vence en 24 horas). Después, un administrador revisará tu solicitud y te avisaremos.',
  ], { texto: 'Confirmar mi correo', url: urlApp(`verificar-correo?t=${tok ?? ''}`) }, 'Si no solicitaste acceso, ignora este correo.');
  await segLog('registro', `Nueva solicitud de acceso: ${nombre} (${email})`, nuevo, p);
  return ok;
}
