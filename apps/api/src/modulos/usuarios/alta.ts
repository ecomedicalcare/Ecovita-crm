import { randomBytes, randomInt } from 'node:crypto';
import { z } from 'zod';
import type { RespuestaAlta, RespuestaPerfil, nuevoUsuarioSchema } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { hashPassword } from '@/lib/auth/password';
import { num, uno as fila } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import { validarPassword } from '../acceso/password';
import { politica } from '../acceso/politica';
import type { Peticion } from '../acceso/registro';
import { crearToken, invalidarTokens } from '../acceso/tokens';
import { logUsuario } from '../perfil/registro';
import { asignarPorRol } from './permisos';

/**
 * Alta de usuarios = crearUsuario() + crearUsuarioDirecto() + enviarBienvenidaUsuario() de funciones-usuarios.php.
 * Nunca se manda una contraseña por correo: invitación (enlace de 72 h, un solo uso, para que elija la suya) o
 * contraseña temporal (el superadministrador la comunica en persona y deberá cambiarla al entrar).
 */
type Datos = z.output<typeof nuevoUsuarioSchema>;
/** ¿Ya lo usa una cuenta? (las de la papelera también cuentan: al restaurarlas chocarían) */
const usado = async (campo: 'usuario' | 'email', v: string, excluir = 0) =>
  (await num(`SELECT count(*) FROM seguridad.usuarios WHERE lower(${campo}) = lower(:v) AND id <> :id`, { v, id: excluir })) > 0;

/** verificar_username / verificar_email: libre y con formato válido (excluyendo a la persona que se edita). */
export async function disponible(campo: 'username' | 'email', valor: string, excluir = 0): Promise<boolean> {
  const v = campo === 'email' ? valor.trim().toLowerCase() : valor.trim();
  const valido = campo === 'email' ? z.string().email().max(190).safeParse(v).success : /^[a-zA-Z0-9._]{3,40}$/.test(v);
  return valido && !(await usado(campo === 'email' ? 'email' : 'usuario', v, excluir));
}

/** generar_password: cumple la política (mayúsculas, minúsculas, números y símbolos, sin caracteres ambiguos). */
export async function generarPassword(): Promise<string> {
  const min = Math.max(12, (await politica()).pwdMin);
  const grupos = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!#$%&*+-=?@'];
  const p = grupos.map((g) => g[randomInt(g.length)]!);
  const todo = grupos.join('');
  while (p.length < min) p.push(todo[randomInt(todo.length)]!);
  for (let i = p.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return p.join('');
}

/** Correo de invitación (enviarBienvenidaUsuario): enlace para elegir su contraseña, 72 h. */
export async function enviarInvitacion(uid: number, d: { email: string; nombre: string; username: string; rol: string }, ip: string): Promise<boolean> {
  const tok = await crearToken(uid, 'invitacion', 72 * 60, ip);
  if (!tok) return false;
  const rol = ROLES_INFO[d.rol]?.[0] ?? d.rol;
  return enviarCorreo(d.email, d.nombre, 'Te invitaron al CRM', 'Activa tu cuenta', [
    `Se creó tu cuenta de acceso al CRM. Tu usuario es: ${d.username} · Rol: ${rol}.`,
    'Para activarla, elige tu contraseña con el botón. El enlace es personal, funciona una sola vez y vence en 72 horas.',
  ], { texto: 'Elegir mi contraseña', url: urlApp(`restablecer-contrasena?t=${tok}&invitacion=1`) }, 'Después podrás entrar también con «Continuar con Google» si tu correo es de Gmail.');
}

export async function crearUsuario(yo: number, d: Datos, p: Peticion): Promise<RespuestaAlta> {
  const errores: string[] = [];
  if (await usado('usuario', d.username)) errores.push('Ese nombre de usuario ya existe.');
  if (await usado('email', d.email)) errores.push('Ese correo ya está registrado.');
  if (d.modo === 'temporal') {
    for (const e of await validarPassword(d.password, await politica(), { username: d.username, email: d.email, nombre: d.nombre })) errores.push(`Contraseña: ${e}`);
  }
  if (errores.length) return { success: false, error: errores.join(' ') };

  // En la invitación la contraseña es aleatoria e inutilizable hasta que la persona elija la suya
  const hash = await hashPassword(d.modo === 'temporal' ? d.password : randomBytes(24).toString('hex'));
  const invitacion = d.modo === 'invitacion';
  let id = 0;
  try {
    const f = await fila<{ id: number }>(
      `INSERT INTO seguridad.usuarios (usuario, email, password_hash, nombre, rol, activo, requiere_cambio_password, telefono, creado_por, origen,
                                       password_cambiado_en, email_verificado_en)
       VALUES (:usuario, :email, :hash, :nombre, :rol, true, :cambio, :tel, :yo, :origen, now(), ${invitacion ? 'NULL' : 'now()'}) RETURNING id`,
      { usuario: d.username, email: d.email, hash, nombre: d.nombre, rol: d.rol, cambio: !invitacion, tel: d.telefono.slice(0, 20), yo, origen: invitacion ? 'invitacion' : 'admin' },
    );
    id = Number(f?.id ?? 0);
  } catch (e) {
    const m = (e as Error).message;
    if (/usuario/i.test(m)) return { success: false, error: 'Ese nombre de usuario ya existe.' };
    console.error('[usuarios] crear', m);
    return { success: false, error: 'No se pudo crear el usuario.' };
  }
  await asignarPorRol(id, d.rol);
  await logUsuario(yo, 'crear', `Creó el usuario ${d.nombre} (@${d.username}, rol: ${d.rol}, ${invitacion ? 'invitación por correo' : 'contraseña temporal'})`, id, p);
  const correo = invitacion ? await enviarInvitacion(id, d, p.ip) : false;
  const mensaje = invitacion
    ? correo
      ? `Usuario creado. Le enviamos la invitación a ${d.email} para que elija su contraseña.`
      : 'Usuario creado, pero no se pudo enviar la invitación. Revisa el correo SMTP y usa «Reenviar invitación».'
    : 'Usuario creado con contraseña temporal. Comunícasela en persona: al entrar deberá cambiarla.';
  return { success: true, mensaje, id, correo };
}

/** reenviar_invitacion: anula la anterior y manda una nueva. */
export async function reenviarInvitacion(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  const u = await fila<{ email: string; nombre_completo: string | null; username: string; rol: string }>(
    'SELECT email, nombre AS nombre_completo, usuario AS username, rol FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL', { uid },
  );
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  await invalidarTokens(uid, 'invitacion');
  if (!(await enviarInvitacion(uid, { email: u.email, nombre: u.nombre_completo ?? '', username: u.username, rol: u.rol }, p.ip))) {
    return { success: false, error: 'No se pudo enviar el correo. Revisa Configuraciones › Correo SMTP.' };
  }
  await logUsuario(yo, 'reenviar_invitacion', `Reenvió la invitación a ${u.nombre_completo ?? u.username}`, uid, p);
  return { success: true, mensaje: `Invitación reenviada a ${u.email}.` };
}
