import type { DetallePapelera, FilaPapelera, ListaPapelera, RespuestaPerfil } from '@ecovita/shared';
import { CATALOGO_PERMISOS } from '@ecovita/shared';
import { ej, num, sel, uno } from '@/lib/pg';
import { cerrarSesionesDe } from '../acceso/contrasena';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Papelera de usuarios = papelera-usuarios.php + papelera-usuarios-actions.php, sobre PostgreSQL: la cuenta no se
 * copia a otra tabla, queda en seguridad.usuarios con deleted_at (y su motivo), inactiva y con sus sesiones cerradas;
 * sus permisos se conservan para restaurarla igual. Listar con búsqueda (20 por página), detalle, restaurar (uno o
 * varios), eliminar para siempre (uno o varios) y vaciar. Retención de 90 días desde que se borró.
 */
const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
const log = (yo: number, accion: string, d: string, p: Peticion, ref?: number) => registrarLog(yo, accion, 'sistema', d, p, { referencia: ref });
const POR_PAGINA = 20;
const RETENCION = "interval '90 days'";

interface Fila {
  id: number; username: string; email: string; nombre_completo: string | null; rol: string;
  fecha_eliminacion: Date | null; eliminado_por_nombre: string | null; motivo_eliminacion: string | null; expira_en: Date | null; dias: number | null;
}
const fila = (u: Fila): FilaPapelera => ({
  id: Number(u.id), usuarioId: Number(u.id), username: u.username, email: u.email, nombre: u.nombre_completo ?? '', rol: u.rol,
  eliminado: iso(u.fecha_eliminacion), eliminadoPor: u.eliminado_por_nombre, motivo: u.motivo_eliminacion ?? '', expira: iso(u.expira_en), dias: Number(u.dias ?? 0),
});
const SELECT = `SELECT u.id, u.usuario AS username, u.email, u.nombre AS nombre_completo, u.rol, u.deleted_at AS fecha_eliminacion,
  u.motivo_borrado AS motivo_eliminacion, u.deleted_at + ${RETENCION} AS expira_en,
  greatest(0, (u.deleted_at + ${RETENCION})::date - current_date) AS dias, b.nombre AS eliminado_por_nombre
  FROM seguridad.usuarios u LEFT JOIN seguridad.usuarios b ON b.id = u.deleted_by`;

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
  return { success: true, mensaje: `Usuario ${nombre} movido a la papelera. Puede restaurarse en 90 días.` };
}

export async function listarPapelera(q: string, pagina: number): Promise<ListaPapelera> {
  const r = { like: `%${q.slice(0, 80)}%` };
  const where = 'WHERE u.deleted_at IS NOT NULL AND (u.nombre ILIKE :like OR u.usuario ILIKE :like OR u.email ILIKE :like)';
  const total = await num(`SELECT count(*) FROM seguridad.usuarios u ${where}`, r);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pag = Math.min(Math.max(1, pagina), paginas);
  const filas = await sel<Fila & Record<string, unknown>>(`${SELECT} ${where} ORDER BY u.deleted_at DESC LIMIT ${POR_PAGINA} OFFSET ${(pag - 1) * POR_PAGINA}`, r);
  const s = await uno<{ n: number; pronto: number }>(
    `SELECT count(*) AS n, count(*) FILTER (WHERE deleted_at + ${RETENCION} <= now() + interval '7 days') AS pronto FROM seguridad.usuarios WHERE deleted_at IS NOT NULL`);
  return { filas: filas.map(fila), total, enPapelera: Number(s?.n ?? 0), expiranPronto: Number(s?.pronto ?? 0), pagina: pag, paginas };
}

/** Detalle para la ventana «Datos del usuario eliminado» (sin el hash: solo datos y los permisos que tenía). */
export async function detallePapelera(id: number): Promise<DetallePapelera | null> {
  const u = await uno<Fila & { telefono: string | null; creado_en: Date | null; ultimo_acceso: Date | null }>(
    `${SELECT.replace('u.deleted_at AS fecha_eliminacion,', 'u.deleted_at AS fecha_eliminacion, u.telefono, u.creado_en, u.ultimo_acceso,')} WHERE u.id = :id AND u.deleted_at IS NOT NULL`,
    { id },
  );
  if (!u) return null;
  const concedidos = new Set((await sel<{ permiso: string }>('SELECT permiso FROM seguridad.usuario_permisos WHERE usuario_id = :id', { id })).map((x) => x.permiso));
  const etiqueta = Object.fromEntries(Object.values(CATALOGO_PERMISOS).flatMap(([, , , ps]) => Object.entries(ps as Record<string, readonly [string, ...unknown[]]>).map(([k, v]) => [k, v[0]])));
  return {
    usuario: { ...fila(u), telefono: u.telefono ?? '', creado: iso(u.creado_en), ultimoAcceso: iso(u.ultimo_acceso) },
    permisos: [...concedidos].filter((k) => k in etiqueta).map((k) => etiqueta[k]!),
  };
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

/** Eliminar para siempre: borra la cuenta; lo que la referenciaba (citas, documentos…) queda sin autor, no se pierde. */
export async function eliminar(yo: number, ids: number[] | 'todo', p: Peticion): Promise<RespuestaPerfil> {
  if (ids === 'todo') {
    const n = await ej('DELETE FROM seguridad.usuarios WHERE deleted_at IS NOT NULL');
    await log(yo, 'vaciar_papelera_usuarios', `Papelera vaciada — ${n} usuarios eliminados`, p);
    return { success: true, mensaje: `Papelera vaciada. ${n} usuario(s) eliminado(s) permanentemente.` };
  }
  const filas = await sel<{ id: number; nombre: string | null; username: string }>(
    'SELECT id, nombre, usuario AS username FROM seguridad.usuarios WHERE id IN (:ids) AND deleted_at IS NOT NULL', { ids });
  if (!filas.length) return { success: false, error: 'Registro no encontrado.' };
  await ej('DELETE FROM seguridad.usuarios WHERE id IN (:ids) AND deleted_at IS NOT NULL', { ids: filas.map((f) => f.id) });
  const solo = filas.length === 1 ? filas[0]! : null;
  await log(yo, solo ? 'eliminar_permanente_usuario' : 'eliminar_masivo_usuarios', solo ? `Eliminado permanentemente: ${solo.nombre ?? ''} (@${solo.username})` : `${filas.length} usuario(s) eliminados permanentemente`, p);
  return { success: true, mensaje: solo ? `Usuario ${solo.nombre || solo.username} eliminado permanentemente.` : `${filas.length} usuario(s) eliminado(s) permanentemente.` };
}

export const hayPapelera = async () => true;
