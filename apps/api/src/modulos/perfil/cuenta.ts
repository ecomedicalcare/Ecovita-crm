import { QueryTypes } from 'sequelize';
import type { DatosPerfilEntrada, RespuestaPerfil } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { cuentaDe, guardarPassword } from '../acceso/contrasena';
import { avisarUsuario, enviarCorreo } from '../acceso/correo';
import { validarPassword } from '../acceso/password';
import { politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { fallo, verificarActual } from './actual';

/**
 * Acciones sobre la propia cuenta de perfil.php: actualizar_perfil, cambiar_password y desvincular_google. Mismos textos,
 * mismas reglas: cambiar TU correo pide tu contraseña y avisa a la dirección anterior; la contraseña nueva cumple la
 * política y cierra tus otras sesiones (esta sigue abierta).
 */
async function log(uid: number, accion: string, modulo: string, desc: string, p: Peticion) {
  try {
    await sequelize().query(
      'INSERT INTO activity_logs (admin_user_id, accion, modulo, descripcion, ip_address, user_agent) VALUES (:uid, :accion, :modulo, :desc, :ip, :ua)',
      { replacements: { uid, accion, modulo, desc: desc.slice(0, 1000), ip: p.ip, ua: p.ua.slice(0, 500) } },
    );
  } catch {
    console.error(`[perfil] ${accion}: ${desc}`);
  }
}

const fechaRd = () =>
  new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date());

export async function actualizarDatos(uid: number, d: DatosPerfilEntrada, p: Peticion): Promise<RespuestaPerfil> {
  const [antes] = await sequelize().query<{ email: string; nombre: string | null }>('SELECT email, nombre_completo AS nombre FROM admin_users WHERE id = :uid', {
    type: QueryTypes.SELECT,
    replacements: { uid },
  });
  if (!antes) return { success: false, error: 'No se pudo cargar tu perfil.' };
  const cambiaEmail = d.email !== antes.email.toLowerCase();
  if (cambiaEmail) {
    const [otro] = await sequelize().query('SELECT id FROM admin_users WHERE email = :email AND id <> :uid LIMIT 1', {
      type: QueryTypes.SELECT,
      replacements: { email: d.email, uid },
    });
    if (otro) return { success: false, error: 'Ese correo ya está registrado.' };
    const v = await verificarActual(uid, d.passwordActual ?? '', p);
    if (v !== 'ok') return fallo(v, 'Para cambiar tu correo escribe tu contraseña actual correctamente.');
  }
  const conTel = await columnaExiste('admin_users', 'telefono');
  const conMod = await columnaExiste('admin_users', 'ultima_modificacion');
  try {
    await sequelize().query(
      `UPDATE admin_users SET nombre_completo = :nombre, email = :email${conTel ? ', telefono = :tel' : ''}${conMod ? ', modificado_por = :uid, ultima_modificacion = NOW()' : ''} WHERE id = :uid`,
      { replacements: { nombre: d.nombre, email: d.email, tel: d.telefono.slice(0, 20), uid } },
    );
  } catch (e) {
    return { success: false, error: /email/i.test((e as Error).message) ? 'Ese correo ya está registrado.' : 'No se pudo actualizar el usuario.' };
  }
  await log(uid, 'editar', 'usuarios', `Actualizó los datos de ${d.nombre}`, p);
  // Cambio de correo: se avisa a la dirección ANTERIOR (si alguien tomó la cuenta, el dueño se entera)
  if (cambiaEmail && (await politica()).avisarCambios) {
    await enviarCorreo(antes.email, antes.nombre ?? '', 'Se cambió el correo de tu cuenta', 'Correo de la cuenta actualizado', [
      `Se cambió el correo de tu cuenta del CRM a ${d.email}. Desde ahora los avisos y enlaces llegarán allí.`,
      `Fecha: ${fechaRd()} · Desde la red ${p.ip}.`,
      'Si no fuiste tú, avisa de inmediato al administrador del sistema.',
    ]);
  }
  return { success: true, mensaje: 'Perfil actualizado correctamente.' };
}

export async function cambiarPassword(uid: number, actual: string, nueva: string, confirmar: string, familia: string | undefined, p: Peticion): Promise<RespuestaPerfil> {
  if (!actual || !nueva || !confirmar) return { success: false, error: 'Completa todos los campos de contraseña.' };
  if (nueva !== confirmar) return { success: false, error: 'Las contraseñas nuevas no coinciden.' };
  const v = await verificarActual(uid, actual, p);
  if (v !== 'ok') return fallo(v, 'La contraseña actual es incorrecta.');
  const u = await cuentaDe(uid);
  if (!u) return { success: false, error: 'No se pudo guardar la contraseña.' };
  const err = await validarPassword(nueva, await politica(), { username: u.username, email: u.email, nombre: u.nombre_completo ?? '', hashActual: u.password });
  if (err.length) return { success: false, error: err.join(' ') };
  if (!(await guardarPassword(uid, nueva, true, familia))) return { success: false, error: 'No se pudo guardar la contraseña.' };
  await segLog('cambiar_password', 'Cambió su contraseña desde el perfil', uid, p);
  await avisarUsuario(uid, 'Tu contraseña fue cambiada', 'Contraseña actualizada', ['Se cambió la contraseña de tu cuenta desde tu perfil y se cerraron tus otras sesiones.'], p);
  return { success: true, mensaje: 'Contraseña cambiada. Se cerraron tus sesiones en otros dispositivos.' };
}

export async function desvincularGoogle(uid: number, pwd: string, p: Peticion): Promise<RespuestaPerfil> {
  if (!(await columnaExiste('admin_users', 'google_id'))) return { success: false, error: 'Tu cuenta no tiene Google vinculado.' };
  const v = await verificarActual(uid, pwd, p);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  await sequelize().query('UPDATE admin_users SET google_id = NULL WHERE id = :uid', { replacements: { uid } });
  await segLog('desvincular_google', 'Desvinculó su cuenta de Google', uid, p);
  await avisarUsuario(uid, 'Se desvinculó tu cuenta de Google', 'Google desvinculado', ['Ya no podrás entrar con «Continuar con Google» hasta volver a vincularla.'], p);
  return { success: true, mensaje: 'Cuenta de Google desvinculada. Puedes volver a vincularla en tu próximo inicio de sesión con Google.' };
}
