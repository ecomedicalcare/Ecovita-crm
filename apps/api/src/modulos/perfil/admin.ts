import { QueryTypes } from 'sequelize';
import type { RespuestaPerfil } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { cfgNum } from '../acceso/config';
import { cerrarSesionesDe, cuentaDe, guardarPassword } from '../acceso/contrasena';
import { avisarUsuario, enviarCorreo } from '../acceso/correo';
import { validarPassword } from '../acceso/password';
import { dosFaRequerido, politica } from '../acceso/politica';
import type { Peticion } from '../acceso/registro';
import { enviarEnlace } from '../acceso/recuperacion';
import { asignarPorRol } from '../usuarios/permisos';
import { ROLES_INFO } from '@ecovita/shared';
import { logUsuario } from './registro';

/**
 * Acciones del superadministrador sobre la cuenta de otra persona (perfil.php?id=X): editar sus datos y su rol,
 * contraseña temporal o enlace, forzar cambio, desbloquear, activar/desactivar, quitar su 2FA, límite de dispositivos,
 * cerrar sus sesiones y olvidar sus dispositivos. Nunca sobre uno mismo (la ruta ya lo impide).
 */
const ROLES = ['superadmin', 'admin', 'editor', 'visor'];
const q = (sql: string, r: Record<string, unknown>) => sequelize().query(sql, { replacements: r });
const uno = async <T extends object>(sql: string, r: Record<string, unknown>) => (await sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r }))[0];

async function usuario(uid: number) {
  return uno<{ nombre: string; email: string; rol: string; telefono: string | null; is_active: number }>(
    `SELECT nombre_completo AS nombre, email, rol, is_active, ${(await columnaExiste('admin_users', 'telefono')) ? 'telefono' : 'NULL AS telefono'} FROM admin_users WHERE id = :uid`,
    { uid },
  );
}
const superadminsActivos = async (excluir: number) =>
  Number((await uno<{ n: number }>("SELECT COUNT(*) AS n FROM admin_users WHERE rol = 'superadmin' AND is_active = 1 AND id <> :excluir", { excluir }))?.n ?? 0);

/** actualizar_perfil de otra persona (actualizarUsuario del CRM): con rol, último superadmin protegido y plantilla de permisos. */
export async function actualizarDe(yo: number, uid: number, d: { nombre: string; email: string; telefono: string; rol?: string }, p: Peticion): Promise<RespuestaPerfil> {
  const antes = await usuario(uid);
  if (!antes) return { success: false, error: 'Usuario no encontrado.' };
  const rol = d.rol && ROLES.includes(d.rol) ? d.rol : antes.rol;
  if (antes.rol === 'superadmin' && rol !== 'superadmin' && (await superadminsActivos(uid)) === 0) return { success: false, error: 'Debe quedar al menos un superadministrador activo.' };
  if (d.email !== antes.email.toLowerCase() && (await uno('SELECT id FROM admin_users WHERE email = :e AND id <> :uid LIMIT 1', { e: d.email, uid }))) {
    return { success: false, error: 'Ese correo ya está registrado.' };
  }
  const tel = await columnaExiste('admin_users', 'telefono');
  const mod = await columnaExiste('admin_users', 'ultima_modificacion');
  try {
    await q(
      `UPDATE admin_users SET nombre_completo = :n, email = :e, rol = :rol${tel ? ', telefono = :t' : ''}${mod ? ', modificado_por = :yo, ultima_modificacion = NOW()' : ''} WHERE id = :uid`,
      { n: d.nombre, e: d.email, t: d.telefono.slice(0, 20), rol, yo, uid },
    );
  } catch (e) {
    return { success: false, error: /email/i.test((e as Error).message) ? 'Ese correo ya está registrado.' : 'No se pudo actualizar el usuario.' };
  }
  if (antes.rol !== rol) await asignarPorRol(uid, rol);
  await logUsuario(yo, 'editar', `Actualizó los datos de ${d.nombre}`, uid, p,
    { nombre_completo: antes.nombre, email: antes.email, telefono: antes.telefono, rol: antes.rol }, { nombre_completo: d.nombre, email: d.email, telefono: d.telefono, rol });
  if (d.email !== antes.email.toLowerCase() && (await politica()).avisarCambios) {
    await enviarCorreo(antes.email, antes.nombre, 'Se cambió el correo de tu cuenta', 'Correo de la cuenta actualizado', [
      `Un administrador cambió el correo de tu cuenta del CRM a ${d.email}. Desde ahora los avisos y enlaces llegarán allí.`,
      `Desde la red ${p.ip}.`,
      'Si no fuiste tú, avisa de inmediato al administrador del sistema.',
    ]);
  }
  return { success: true, mensaje: 'Perfil actualizado correctamente.' };
}

export async function quitar2fa(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  await q('UPDATE admin_users SET two_factor_secret = NULL, two_factor_enabled = 0, two_factor_backup_codes = NULL WHERE id = :uid', { uid });
  await cerrarSesionesDe(uid, undefined, true);
  const u = await usuario(uid);
  await logUsuario(yo, 'desactivar_2fa', 'El superadministrador desactivó su verificación en dos pasos (recuperación de cuenta)', uid, p);
  await avisarUsuario(uid, 'Se desactivó tu verificación en dos pasos', 'Verificación en dos pasos desactivada', ['El superadministrador desactivó la verificación en dos pasos de tu cuenta para que puedas recuperar el acceso.'], p);
  const exige = u && dosFaRequerido(await politica(), u.rol);
  return { success: true, mensaje: `Verificación en dos pasos desactivada y sesiones cerradas.${exige ? ' Como su rol la exige, deberá configurarla de nuevo al entrar.' : ''}` };
}

/** resetearPassword: contraseña TEMPORAL (política, cierra sesiones, deberá cambiarla al entrar). */
export async function passwordTemporal(yo: number, uid: number, pwd: string, pwd2: string, p: Peticion): Promise<RespuestaPerfil> {
  if (!pwd || pwd !== pwd2) return { success: false, error: 'Las contraseñas no coinciden.' };
  const u = await cuentaDe(uid);
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  const err = await validarPassword(pwd, await politica(), { username: u.username, email: u.email, nombre: u.nombre_completo ?? '' });
  if (err.length) return { success: false, error: err.join(' ') };
  if (!(await guardarPassword(uid, pwd, true))) return { success: false, error: 'Error al guardar la contraseña.' };
  await q('UPDATE admin_users SET requiere_cambio_password = 1 WHERE id = :uid', { uid });
  await logUsuario(yo, 'cambiar_password', `Asignó una contraseña temporal a ${u.nombre_completo}. Motivo: Contraseña temporal asignada desde su perfil`, uid, p);
  await avisarUsuario(uid, 'Se restableció tu contraseña', 'Contraseña restablecida por un administrador', ['Un administrador te asignó una contraseña temporal. Te la comunicará en persona; al entrar, el sistema te pedirá elegir una nueva.'], p);
  return { success: true, mensaje: 'Contraseña temporal asignada. Sus sesiones se cerraron y deberá elegir una nueva al entrar.' };
}

export async function mandarEnlace(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  const u = await usuario(uid);
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  if (!(await enviarEnlace(uid, true, p.ip))) return { success: false, error: 'No se pudo enviar el correo. Revisa Configuraciones › Correo SMTP.' };
  await logUsuario(yo, 'enviar_reset', `Envió un enlace para restablecer la contraseña a ${u.nombre}`, uid, p);
  return { success: true, mensaje: `Enlace enviado a ${u.email}. Vence en 2 horas y funciona una sola vez.` };
}

export async function forzarCambio(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  await q('UPDATE admin_users SET requiere_cambio_password = 1 WHERE id = :uid', { uid });
  await logUsuario(yo, 'forzar_cambio_password', `Forzó el cambio de contraseña de: ${(await usuario(uid))?.nombre ?? uid}`, uid, p);
  return { success: true, mensaje: 'Se le pedirá cambiar la contraseña en su próximo inicio de sesión (o en su próxima acción si ya está conectado).' };
}

export async function desbloquear(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  await q('UPDATE admin_users SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = :uid', { uid });
  await logUsuario(yo, 'desbloquear', `Desbloqueó la cuenta de ${(await usuario(uid))?.nombre ?? uid}`, uid, p);
  return { success: true, mensaje: 'Cuenta desbloqueada.' };
}

/** cambiarEstadoUsuario: nunca la propia; el último superadmin activo no se desactiva; desactivar cierra todo. */
export async function cambiarEstado(yo: number, uid: number, activo: boolean, p: Peticion): Promise<RespuestaPerfil> {
  if (uid === yo) return { success: false, error: 'No puedes desactivar tu propia cuenta.' };
  const u = await usuario(uid);
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  if (!activo && u.rol === 'superadmin' && (await superadminsActivos(uid)) === 0) return { success: false, error: 'Debe quedar al menos un superadministrador activo.' };
  await q(`UPDATE admin_users SET is_active = :a${(await columnaExiste('admin_users', 'ultima_modificacion')) ? ', modificado_por = :yo, ultima_modificacion = NOW()' : ''} WHERE id = :uid`, { a: activo ? 1 : 0, yo, uid });
  if (!activo) await cerrarSesionesDe(uid);
  await logUsuario(yo, 'cambiar_estado', `${activo ? 'Activó' : 'Desactivó'} la cuenta de ${u.nombre}`, uid, p, { is_active: Number(u.is_active) }, { is_active: activo ? 1 : 0 });
  return { success: true, mensaje: activo ? 'Usuario activado correctamente.' : 'Usuario desactivado y desconectado de todos sus dispositivos.' };
}

/** guardar_limite_sesiones: 0–10 o por defecto (null); no al superadmin; cierra al instante las sesiones que sobren. */
export async function guardarLimite(yo: number, uid: number, crudo: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await usuario(uid);
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  if (u.rol === 'superadmin') return { success: false, error: 'El superadministrador no tiene límite de dispositivos.' };
  if (!(await columnaExiste('admin_users', 'max_sesiones'))) return { success: false, error: 'La base aún no tiene el límite de dispositivos.' };
  const lim = crudo === '' ? null : Math.max(0, Math.min(10, Number.parseInt(crudo, 10) || 0));
  await q('UPDATE admin_users SET max_sesiones = :lim WHERE id = :uid', { lim, uid });
  const efectivo = lim ?? (await cfgNum('seg_sesiones_default', 0, 0, 10));
  let cerradas = 0;
  if (efectivo > 0) {
    const ids = (await sequelize().query<{ id: number }>('SELECT id FROM sesiones_activas WHERE admin_user_id = :uid ORDER BY fecha_actividad DESC, id DESC', { type: QueryTypes.SELECT, replacements: { uid } }).catch(() => [])).map((s) => s.id);
    for (const id of ids.slice(efectivo)) {
      await q('DELETE FROM sesiones_activas WHERE id = :id', { id });
      cerradas++;
    }
  }
  await logUsuario(yo, 'limite_sesiones', `Fijó el límite de dispositivos de ${u.nombre}: ${lim === null ? 'valor por defecto' : lim === 0 ? 'ilimitado' : lim}`, uid, p);
  return { success: true, mensaje: `Límite guardado.${cerradas ? ` Se cerraron ${cerradas} sesión(es) que sobraban.` : ''}` };
}

export async function cerrarSesionesUsuario(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  const n = Number((await uno<{ n: number }>('SELECT COUNT(*) AS n FROM sesiones_activas WHERE admin_user_id = :uid', { uid }).catch(() => undefined))?.n ?? 0);
  await cerrarSesionesDe(uid, undefined, true);
  await logUsuario(yo, 'cerrar_sesiones', `Cerró todas las sesiones del usuario: ${(await usuario(uid))?.nombre ?? uid}`, uid, p);
  return { success: true, mensaje: `${n} sesión(es) cerrada(s). También se olvidaron sus dispositivos de confianza.` };
}

export async function olvidarDispositivosDe(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  const [, meta] = (await q('DELETE FROM dispositivos_confianza WHERE admin_user_id = :uid', { uid }).catch(() => [null, 0])) as [unknown, { affectedRows?: number } | number];
  const n = typeof meta === 'number' ? meta : (meta?.affectedRows ?? 0);
  await logUsuario(yo, 'olvidar_dispositivos', `Quitó los dispositivos de confianza de ${(await usuario(uid))?.nombre ?? uid}`, uid, p);
  return { success: true, mensaje: `${n} dispositivo(s) de confianza eliminados.` };
}

/** aplicar_plantilla: vuelve a los permisos por defecto de su rol (se pierden los ajustes hechos a mano). */
export async function aplicarPlantilla(yo: number, uid: number, p: Peticion): Promise<RespuestaPerfil> {
  const u = await usuario(uid);
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  if (u.rol === 'superadmin') return { success: false, error: 'El superadministrador siempre tiene todos los permisos.' };
  if (!(await asignarPorRol(uid, u.rol))) return { success: false, error: 'No se pudieron guardar los permisos.' };
  await logUsuario(yo, 'editar_permisos', `Aplicó la plantilla «${ROLES_INFO[u.rol]?.[0] ?? u.rol}» a ${u.nombre}`, uid, p);
  return { success: true, mensaje: 'Plantilla aplicada.' };
}
