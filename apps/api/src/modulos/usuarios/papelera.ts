import { QueryTypes } from 'sequelize';
import type { DetallePapelera, FilaPapelera, ListaPapelera, RespuestaPerfil } from '@ecovita/shared';
import { CATALOGO_PERMISOS } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { cerrarSesionesDe } from '../acceso/contrasena';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { restaurarFila } from './restaurar';

/**
 * Papelera de usuarios = papelera-usuarios.php + papelera-usuarios-actions.php: mover (se guarda todo, con sus
 * permisos en JSON, y se cierran sus sesiones), listar con búsqueda (20 por página), detalle, restaurar (uno o varios),
 * eliminar para siempre (uno o varios) y vaciar. Retención de 90 días: `expira_en` la calcula la base.
 */
const sel = <T extends object>(sql: string, r: Record<string, unknown> = {}) => sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r });
const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
const log = (yo: number, accion: string, d: string, p: Peticion, ref?: number) => registrarLog(yo, accion, 'sistema', d, p, { referencia: ref });
const POR_PAGINA = 20;
/** Fecha leída de la base → texto en la misma zona (-04:00) para volver a escribirla sin correrla de hora. */
const fb = (d: unknown) => (d instanceof Date ? fechaBd(d) : d ?? null);

interface Fila {
  id: number; usuario_id_original: number; username: string; email: string; nombre_completo: string | null; rol: string;
  fecha_eliminacion: Date | null; eliminado_por_nombre: string | null; motivo_eliminacion: string | null; expira_en: Date | null; dias: number | null;
}
const fila = (u: Fila): FilaPapelera => ({
  id: Number(u.id), usuarioId: Number(u.usuario_id_original), username: u.username, email: u.email, nombre: u.nombre_completo ?? '', rol: u.rol,
  eliminado: iso(u.fecha_eliminacion), eliminadoPor: u.eliminado_por_nombre, motivo: u.motivo_eliminacion ?? '', expira: iso(u.expira_en), dias: Number(u.dias ?? 0),
});
const SELECT = `SELECT pu.id, pu.usuario_id_original, pu.username, pu.email, pu.nombre_completo, pu.rol, pu.fecha_eliminacion, pu.motivo_eliminacion,
  pu.expira_en, DATEDIFF(pu.expira_en, NOW()) AS dias, au.nombre_completo AS eliminado_por_nombre
  FROM papelera_usuarios pu LEFT JOIN admin_users au ON au.id = pu.eliminado_por`;

export async function moverPapelera(yo: number, uid: number, motivo: string, p: Peticion): Promise<RespuestaPerfil> {
  if (uid === yo) return { success: false, error: 'No puedes moverte a ti mismo a la papelera.' };
  const [u] = await sel<Record<string, unknown>>('SELECT * FROM admin_users WHERE id = :uid', { uid });
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  const nombre = String(u.nombre_completo ?? u.username);
  if (u.rol === 'superadmin' && Number(u.is_active) === 1) {
    const [x] = await sel<{ n: number }>("SELECT COUNT(*) AS n FROM admin_users WHERE rol = 'superadmin' AND is_active = 1 AND id <> :uid", { uid });
    if (!Number(x?.n)) return { success: false, error: 'Debe quedar al menos un superadministrador activo.' };
  }
  if ((await sel('SELECT id FROM papelera_usuarios WHERE usuario_id_original = :uid', { uid }).catch(() => [])).length) {
    return { success: false, error: `El usuario ${nombre} ya está en la papelera.` };
  }
  const [perm] = await sel<Record<string, unknown>>('SELECT * FROM permisos WHERE admin_user_id = :uid', { uid }).catch(() => []);
  const r = {
    uid, username: u.username, email: u.email, hash: u.password, nombre: u.nombre_completo ?? null, foto: u.foto_perfil ?? null, bio: u.bio ?? null,
    tel: u.telefono ?? null, rol: u.rol, notas: u.notas_internas ?? null, intentos: Number(u.intentos_fallidos ?? 0), ip: u.ip_ultimo_acceso ?? null,
    acceso: fb(u.ultimo_acceso), creado: fb(u.created_at ?? u.fecha_creacion), perms: perm ? JSON.stringify(perm) : null, yo, motivo: motivo.slice(0, 255),
  };
  try {
    await sequelize().query(
      `INSERT INTO papelera_usuarios (usuario_id_original, username, email, password_hash, nombre_completo, foto_perfil, bio, telefono, rol, notas_internas,
         intentos_fallidos, ip_ultimo_acceso, ultimo_acceso, created_at_original, permisos_json, eliminado_por, motivo_eliminacion)
       VALUES (:uid, :username, :email, :hash, :nombre, :foto, :bio, :tel, :rol, :notas, :intentos, :ip, :acceso, :creado, :perms, :yo, :motivo)`,
      { replacements: r },
    );
  } catch (e) {
    console.error('[papelera usuarios]', (e as Error).message);
    return { success: false, error: 'No se pudo mover a la papelera.' };
  }
  // Fuera de todo: sesiones, dispositivos de confianza, enlaces pendientes, permisos y la cuenta
  await cerrarSesionesDe(uid, undefined, true);
  for (const sql of ['DELETE FROM auth_tokens WHERE admin_user_id = :uid', 'DELETE FROM permisos WHERE admin_user_id = :uid', 'DELETE FROM admin_users WHERE id = :uid']) {
    await sequelize().query(sql, { replacements: { uid } }).catch(() => undefined);
  }
  await log(yo, 'mover_papelera_usuario', `Movido a papelera: ${nombre} (@${String(u.username)}) — Motivo: ${motivo}`, p, uid);
  return { success: true, mensaje: `Usuario ${nombre} movido a la papelera. Puede restaurarse en 90 días.` };
}

export async function listarPapelera(q: string, pagina: number): Promise<ListaPapelera> {
  const like = `%${q.slice(0, 80)}%`;
  const where = 'WHERE pu.nombre_completo LIKE :like OR pu.username LIKE :like OR pu.email LIKE :like';
  const vacia: ListaPapelera = { filas: [], total: 0, enPapelera: 0, expiranPronto: 0, pagina: 1, paginas: 1 };
  try {
    const [t] = await sel<{ n: number }>(`SELECT COUNT(*) AS n FROM papelera_usuarios pu ${where}`, { like });
    const total = Number(t?.n ?? 0);
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    const pag = Math.min(Math.max(1, pagina), paginas);
    const filas = await sel<Fila>(`${SELECT} ${where} ORDER BY pu.fecha_eliminacion DESC LIMIT ${POR_PAGINA} OFFSET ${(pag - 1) * POR_PAGINA}`, { like });
    const [s] = await sel<{ n: number; pronto: number | null }>('SELECT COUNT(*) AS n, SUM(expira_en <= DATE_ADD(NOW(), INTERVAL 7 DAY)) AS pronto FROM papelera_usuarios');
    return { filas: filas.map(fila), total, enPapelera: Number(s?.n ?? 0), expiranPronto: Number(s?.pronto ?? 0), pagina: pag, paginas };
  } catch {
    return vacia; // sin tabla: papelera vacía
  }
}

/** Detalle para la ventana «Datos del usuario eliminado» (sin el hash: solo datos y los permisos que tenía). */
export async function detallePapelera(id: number): Promise<DetallePapelera | null> {
  const [u] = await sel<Fila & { telefono: string | null; created_at_original: Date | null; ultimo_acceso: Date | null; permisos_json: string | null }>(
    `${SELECT.replace('pu.expira_en,', 'pu.expira_en, pu.telefono, pu.created_at_original, pu.ultimo_acceso, pu.permisos_json,')} WHERE pu.id = :id`,
    { id },
  ).catch(() => []);
  if (!u) return null;
  let perms: Record<string, unknown> = {};
  try {
    perms = JSON.parse(u.permisos_json ?? '{}') as Record<string, unknown>;
  } catch {
    /* JSON dañado */
  }
  const etiqueta = Object.fromEntries(Object.values(CATALOGO_PERMISOS).flatMap(([, , , ps]) => Object.entries(ps as Record<string, readonly [string, ...unknown[]]>).map(([k, v]) => [k, v[0]])));
  return {
    usuario: { ...fila(u), telefono: u.telefono ?? '', creado: iso(u.created_at_original), ultimoAcceso: iso(u.ultimo_acceso) },
    permisos: Object.entries(perms).filter(([k, v]) => k in etiqueta && Number(v) === 1).map(([k]) => etiqueta[k]!),
  };
}

export async function restaurar(yo: number, ids: number[], p: Peticion): Promise<RespuestaPerfil> {
  let n = 0;
  const nombres: string[] = [];
  for (const id of ids) {
    const [f] = await sel<Record<string, unknown>>('SELECT * FROM papelera_usuarios WHERE id = :id', { id }).catch(() => []);
    if (!f) continue;
    if (await restaurarFila(f, yo)) (n++, nombres.push(String(f.nombre_completo ?? f.username)));
  }
  if (!n) return { success: false, error: 'No se pudo restaurar: el usuario o el correo ya existen en otra cuenta.' };
  await log(yo, n === 1 ? 'restaurar_usuario' : 'restaurar_masivo_usuarios', n === 1 ? `Restaurado: ${nombres[0]}` : `${n} usuario(s) restaurados desde papelera`, p);
  return { success: true, mensaje: n === 1 ? `Usuario ${nombres[0]} restaurado correctamente. Ya puede iniciar sesión.` : `${n} usuario(s) restaurado(s) correctamente.` };
}

export async function eliminar(yo: number, ids: number[] | 'todo', p: Peticion): Promise<RespuestaPerfil> {
  if (ids === 'todo') {
    const [t] = await sel<{ n: number }>('SELECT COUNT(*) AS n FROM papelera_usuarios').catch(() => [{ n: 0 }]);
    await sequelize().query('DELETE FROM papelera_usuarios').catch(() => undefined);
    await log(yo, 'vaciar_papelera_usuarios', `Papelera vaciada — ${Number(t?.n ?? 0)} usuarios eliminados`, p);
    return { success: true, mensaje: `Papelera vaciada. ${Number(t?.n ?? 0)} usuario(s) eliminado(s) permanentemente.` };
  }
  const filas = await sel<{ id: number; nombre: string | null; username: string }>('SELECT id, nombre_completo AS nombre, username FROM papelera_usuarios WHERE id IN (:ids)', { ids }).catch(() => []);
  if (!filas.length) return { success: false, error: 'Registro no encontrado.' };
  await sequelize().query('DELETE FROM papelera_usuarios WHERE id IN (:ids)', { replacements: { ids: filas.map((f) => f.id) } });
  const uno = filas.length === 1 ? filas[0]! : null;
  await log(yo, uno ? 'eliminar_permanente_usuario' : 'eliminar_masivo_usuarios', uno ? `Eliminado permanentemente: ${uno.nombre ?? ''} (@${uno.username})` : `${filas.length} usuario(s) eliminados permanentemente`, p);
  return { success: true, mensaje: uno ? `Usuario ${uno.nombre ?? uno.username} eliminado permanentemente.` : `${filas.length} usuario(s) eliminado(s) permanentemente.` };
}

export const hayPapelera = () => columnaExiste('papelera_usuarios', 'id');
