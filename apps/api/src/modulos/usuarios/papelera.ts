import type { RespuestaPerfil } from '@ecovita/shared';
import { ej, num, uno } from '@/lib/pg';
import { cerrarSesionesDe } from '../acceso/contrasena';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Cuentas de usuario a la papelera y de vuelta: la cuenta queda en seguridad.usuarios con deleted_at (y su motivo), inactiva y
 * con sus sesiones cerradas; sus permisos se conservan para restaurarla igual. Se ven, se restauran y se borran para siempre en
 * la Papelera general (pap-5).
 */
const log = (yo: number, accion: string, d: string, p: Peticion, ref?: number) => registrarLog(yo, accion, 'sistema', d, p, { referencia: ref });

export async function moverPapelera(yo: number, uid: number, motivo: string, p: Peticion): Promise<RespuestaPerfil> {
  if (uid === yo) return { success: false, error: 'No puedes moverte a ti mismo a la papelera.' };
  const u = await uno<{ nombre: string; usuario: string; rol: string; activo: boolean; deleted_at: Date | null }>(
    'SELECT nombre, usuario, rol, activo, deleted_at FROM seguridad.usuarios WHERE id = :uid', { uid });
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  const nombre = u.nombre || u.usuario;
  if (u.deleted_at) return { success: false, error: `El usuario ${nombre} ya está en la papelera.` };
  if (u.rol === 'superadmin' && u.activo
    && !(await num("SELECT count(*) FROM seguridad.usuarios WHERE rol = 'superadmin' AND activo AND deleted_at IS NULL AND id <> :uid", { uid }))) {
    return { success: false, error: 'Debe quedar al menos un superadministrador activo.' };
  }
  // `deleted_at IS NULL`: dos envíos a la vez no pueden anotar como «desactivada» una cuenta que estaba activa
  if (!(await ej('UPDATE seguridad.usuarios SET deleted_at = now(), deleted_by = :yo, motivo_borrado = :m, activo_antes = activo, activo = false WHERE id = :uid AND deleted_at IS NULL', { uid, yo, m: motivo.slice(0, 255) })))
    return { success: false, error: `El usuario ${nombre} ya está en la papelera.` };
  // Fuera de todo: sesiones, dispositivos de confianza y enlaces pendientes (los permisos se quedan para restaurarla)
  await cerrarSesionesDe(uid, undefined, true);
  await ej('DELETE FROM seguridad.tokens WHERE usuario_id = :uid', { uid });
  await log(yo, 'mover_papelera_usuario', `Movido a papelera: ${nombre} (@${u.usuario}) — Motivo: ${motivo}`, p, uid);
  return { success: true, mensaje: `Usuario ${nombre} movido a la papelera.` };
}

/**
 * Restaurar = restaurarUno: la cuenta vuelve como estaba (activa o desactivada; Carlos, 1-ene-2027), sin intentos fallidos y con sus permisos. Si mientras tanto otra
 * cuenta tomó su usuario o su correo, no se restaura.
 */
export async function restaurar(yo: number, ids: number[], p: Peticion): Promise<RespuestaPerfil> {
  let n = 0, apagada = false;
  const nombres: string[] = [];
  for (const id of ids) {
    const f = await uno<{ usuario: string; email: string; nombre: string; activa: boolean }>('SELECT usuario, email, nombre, coalesce(activo_antes, true) AS activa FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NOT NULL', { id });
    if (!f) continue;
    const choca = await num(
      'SELECT count(*) FROM seguridad.usuarios WHERE id <> :id AND deleted_at IS NULL AND (lower(usuario) = lower(:u) OR (:e <> \'\' AND lower(email) = lower(:e)))',
      { id, u: f.usuario, e: f.email ?? '' },
    );
    if (choca) continue;
    const hecho = await ej(
      'UPDATE seguridad.usuarios SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL, activo = coalesce(activo_antes, true), activo_antes = NULL, intentos_fallidos = 0, bloqueado_hasta = NULL, actualizado_por = :yo WHERE id = :id AND deleted_at IS NOT NULL',
      { id, yo },
    );
    if (!hecho) continue; // otra persona la restauró en ese mismo instante
    n++;
    apagada = !f.activa;
    nombres.push(f.nombre || f.usuario);
  }
  if (!n) return { success: false, error: 'No se pudo restaurar: el usuario o el correo ya existen en otra cuenta.' };
  await log(yo, n === 1 ? 'restaurar_usuario' : 'restaurar_masivo_usuarios', n === 1 ? `Restaurado: ${nombres[0]}` : `${n} usuario(s) restaurados desde papelera`, p);
  return { success: true, mensaje: n === 1 ? `Usuario ${nombres[0]} restaurado correctamente. ${apagada ? 'Sigue desactivado, como estaba.' : 'Ya puede iniciar sesión.'}` : `${n} usuario(s) restaurado(s) correctamente.` };
}
