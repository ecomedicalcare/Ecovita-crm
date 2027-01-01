import type { DatosPerfilEntrada, RespuestaPerfil } from '@ecovita/shared';
import { ej, num, uno } from '@/lib/pg';
import { registrarLog } from './registro';
import { cuentaDe, guardarPassword } from '../acceso/contrasena';
import { avisarUsuario } from '../acceso/correo';
import { validarPassword } from '../acceso/password';
import { politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { fallo, verificarActual } from './actual';
import { pedirCambio } from './cambioCorreo';

/**
 * Acciones sobre la propia cuenta de perfil.php: actualizar_perfil, cambiar_password (Google y Microsoft: acceso/externo/perfil.ts). Mismos textos,
 * mismas reglas: cambiar TU correo pide tu contraseña y se confirma desde el correo nuevo (cambioCorreo.ts); la contraseña nueva cumple la
 * política y cierra tus otras sesiones (esta sigue abierta).
 */
const log = (uid: number, accion: string, modulo: string, desc: string, p: Peticion) => registrarLog(uid, accion, modulo, desc, p);

export async function actualizarDatos(uid: number, d: DatosPerfilEntrada, p: Peticion): Promise<RespuestaPerfil> {
  const antes = await uno<{ email: string; nombre: string | null }>('SELECT email, nombre FROM seguridad.usuarios WHERE id = :uid', { uid });
  if (!antes) return { success: false, error: 'No se pudo cargar tu perfil.' };
  const cambiaEmail = d.email !== (antes.email ?? '').toLowerCase();
  if (cambiaEmail) {
    const otro = await num('SELECT count(*) FROM seguridad.usuarios WHERE lower(email) = lower(:email) AND id <> :uid', { email: d.email, uid });
    if (otro) return { success: false, error: 'Ese correo ya está registrado.' };
    const v = await verificarActual(uid, d.passwordActual ?? '', p);
    if (v !== 'ok') return fallo(v, 'Para cambiar tu correo escribe tu contraseña actual correctamente.');
  }
  try {
    await ej('UPDATE seguridad.usuarios SET nombre = :nombre, telefono = :tel, actualizado_por = :uid WHERE id = :uid', {
      nombre: d.nombre, tel: d.telefono.slice(0, 20), uid,
    });
  } catch {
    return { success: false, error: 'No se pudo actualizar el usuario.' };
  }
  await log(uid, 'editar', 'usuarios', `Actualizó los datos de ${d.nombre}`, p);
  if (cambiaEmail) {
    const error = await pedirCambio(uid, d.email, p);
    if (error) return { success: false, error };
    return { success: true, mensaje: `Te enviamos un enlace a ${d.email}. Tu correo cambia cuando lo abras.` };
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
