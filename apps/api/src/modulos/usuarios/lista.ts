import { QueryTypes } from 'sequelize';
import type { FilaUsuario, StatsUsuarios } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { cfgNum } from '../acceso/config';
import { dosFaRequerido, politica } from '../acceso/politica';

/**
 * Lista y pulso de Gestión de usuarios = obtenerUsuarios() + obtenerEstadisticasUsuarios() de funciones-usuarios.php.
 * Las solicitudes del registro público sin aprobar no salen en la lista (van en «Solicitudes»). Sin secretos.
 */
const sel = async <T extends object>(sql: string, r: Record<string, unknown> = {}): Promise<T[]> => {
  try {
    return await sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r });
  } catch (e) {
    console.error('[usuarios]', (e as Error).message);
    return [];
  }
};
const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);

export interface FiltrosUsuarios {
  q?: string;
  rol?: string;
  /** '1' activos, '0' inactivos, 'bloqueado'. */
  estado?: string;
  vista?: 'usuarios' | 'solicitudes';
}

interface Fila {
  id: number; username: string; email: string; nombre_completo: string | null; telefono: string | null; rol: string; is_active: number;
  foto_perfil: string | null; creado: Date | null; ultimo_acceso: Date | null; two_factor_enabled: number; bloqueado_hasta: Date | null;
  intentos_fallidos: number; requiere_cambio_password: number; google: number; origen: string | null; email_verificado_en: Date | null;
  max_sesiones: number | null; solicitud_nota: string | null; sesiones: number; actividad: Date | null; creado_por_nombre: string | null;
}

/** Sesión de Ecognia viva: sin revocar, sin vencer y usada dentro del tiempo de inactividad (fechas en -04:00). */
const VIVA = 'j.revocado_en IS NULL AND j.expira_en > :ahora AND j.creado_en >= :desde';
const ventana = async () => ({ ahora: fechaBd(new Date()), desde: fechaBd(new Date(Date.now() - (await politica()).inactividadSeg * 1000)), hace15: fechaBd(new Date(Date.now() - 15 * 60_000)) });

async function col(c: string, alias = c) {
  return (await columnaExiste('admin_users', c)) ? `u.${c} AS ${alias}` : `NULL AS ${alias}`;
}

/** Filtro de la vista: usuarios (sin solicitudes pendientes) o solo las solicitudes. */
async function filtroVista(vista: 'usuarios' | 'solicitudes', a = 'u.') {
  if (!(await columnaExiste('admin_users', 'origen'))) return vista === 'solicitudes' ? ' AND 1 = 0' : '';
  const pend = `(${a}origen = 'registro' AND ${a}aprobado_en IS NULL)`;
  return vista === 'solicitudes' ? ` AND ${pend}` : ` AND NOT ${pend}`;
}

export async function listarUsuarios(f: FiltrosUsuarios): Promise<FilaUsuario[]> {
  const fecha = (await columnaExiste('admin_users', 'fecha_creacion')) ? 'u.fecha_creacion' : (await columnaExiste('admin_users', 'created_at')) ? 'u.created_at' : 'NULL';
  const cols = [
    await col('telefono'), await col('foto_perfil'), await col('ultimo_acceso'), await col('origen'), await col('email_verificado_en'), await col('max_sesiones'), await col('solicitud_nota'),
    (await columnaExiste('admin_users', 'google_id')) ? "(u.google_id IS NOT NULL AND u.google_id <> '') AS google" : '0 AS google',
  ].join(', ');
  const creador = await columnaExiste('admin_users', 'creado_por');
  let where = `WHERE 1 = 1${await filtroVista(f.vista ?? 'usuarios')}`;
  const r: Record<string, unknown> = {};
  if (f.rol && ['superadmin', 'admin', 'editor', 'visor'].includes(f.rol)) (where += ' AND u.rol = :rol'), (r.rol = f.rol);
  if (f.estado === '0' || f.estado === '1') (where += ' AND u.is_active = :act'), (r.act = Number(f.estado));
  if (f.q) (where += ' AND (u.username LIKE :q OR u.nombre_completo LIKE :q OR u.email LIKE :q)'), (r.q = `%${f.q.slice(0, 80)}%`);
  Object.assign(r, await ventana());
  const filas = await sel<Fila>(
    `SELECT u.id, u.username, u.email, u.nombre_completo, u.rol, u.is_active, u.two_factor_enabled, u.bloqueado_hasta, u.intentos_fallidos,
            u.requiere_cambio_password, ${fecha} AS creado, ${cols},
            (SELECT COUNT(*) FROM sesiones_activas s WHERE s.admin_user_id = u.id)
              + (SELECT COUNT(DISTINCT j.familia) FROM jwt_sesiones j WHERE j.admin_user_id = u.id AND ${VIVA}) AS sesiones,
            GREATEST(COALESCE((SELECT MAX(s.fecha_actividad) FROM sesiones_activas s WHERE s.admin_user_id = u.id), '1970-01-01'),
                     COALESCE((SELECT MAX(j.creado_en) FROM jwt_sesiones j WHERE j.admin_user_id = u.id AND ${VIVA}), '1970-01-01')) AS actividad,
            ${creador ? 'c.nombre_completo' : 'NULL'} AS creado_por_nombre
       FROM admin_users u ${creador ? 'LEFT JOIN admin_users c ON c.id = u.creado_por' : ''}
       ${where} ORDER BY ${fecha === 'NULL' ? 'u.id' : fecha} DESC, u.id DESC`,
    r,
  );
  const medicos = new Set(
    filas.length
      ? (await sequelize()
          .query<{ id: number }>(`SELECT admin_user_id AS id FROM medicos WHERE admin_user_id IN (${filas.map((x) => Number(x.id)).join(',')})`, { type: QueryTypes.SELECT })
          .catch(() => [])) // sin tabla de médicos
          .map((m) => Number(m.id))
      : [],
  );
  const pol = await politica();
  const defecto = await cfgNum('seg_sesiones_default', 0, 0, 10);
  const lista = filas.map((u): FilaUsuario => {
    const bloq = !!u.bloqueado_hasta && new Date(u.bloqueado_hasta).getTime() > Date.now();
    return {
      id: Number(u.id), username: u.username, email: u.email, nombre: u.nombre_completo ?? '', telefono: u.telefono ?? '', rol: u.rol,
      activo: Number(u.is_active) === 1, foto: u.foto_perfil ?? '', creado: iso(u.creado), creadoPor: u.creado_por_nombre,
      ultimoAcceso: iso(u.ultimo_acceso), actividad: u.actividad && new Date(u.actividad).getFullYear() > 1970 ? iso(u.actividad) : null, sesiones: Number(u.sesiones ?? 0), dosfa: Number(u.two_factor_enabled) === 1,
      dosfaExigida: dosFaRequerido(pol, u.rol), bloqueado: bloq, intentos: Number(u.intentos_fallidos ?? 0),
      cambioPendiente: Number(u.requiere_cambio_password) === 1, google: Number(u.google) === 1, medico: medicos.has(Number(u.id)),
      invitacionPendiente: u.origen === 'invitacion' && !u.email_verificado_en,
      verificado: !!u.email_verificado_en,
      nota: u.solicitud_nota ?? '',
      limite: u.rol === 'superadmin' ? 0 : u.max_sesiones !== null && u.max_sesiones !== undefined ? Number(u.max_sesiones) : defecto,
    };
  });
  return f.estado === 'bloqueado' ? lista.filter((u) => u.bloqueado) : lista;
}

export async function statsUsuarios(): Promise<StatsUsuarios> {
  const filtro = await filtroVista('usuarios', '');
  const porRol = Object.fromEntries(
    (await sel<{ rol: string; n: number }>(`SELECT rol, COUNT(*) AS n FROM admin_users WHERE is_active = 1${filtro} GROUP BY rol`)).map((x) => [x.rol, Number(x.n)]),
  );
  const [t] = await sel<Record<string, number | null>>(
    `SELECT COUNT(*) AS total, SUM(is_active = 1) AS activos, SUM(is_active = 0) AS inactivos, SUM(is_active = 1 AND two_factor_enabled = 1) AS con2fa,
            SUM(bloqueado_hasta > NOW()) AS bloqueados FROM admin_users WHERE 1 = 1${filtro}`,
  );
  // Conectados en los últimos 15 min: en el CRM o en Ecognia
  const [c] = await sel<{ n: number }>(
    `SELECT COUNT(DISTINCT id) AS n FROM (SELECT admin_user_id AS id FROM sesiones_activas WHERE fecha_actividad > DATE_SUB(NOW(), INTERVAL 15 MINUTE)
       UNION SELECT admin_user_id FROM jwt_sesiones WHERE revocado_en IS NULL AND creado_en >= :hace15) x`,
    await ventana(),
  );
  const pend = (await columnaExiste('admin_users', 'origen'))
    ? Number((await sel<{ n: number }>("SELECT COUNT(*) AS n FROM admin_users WHERE origen = 'registro' AND aprobado_en IS NULL"))[0]?.n ?? 0)
    : 0;
  const n = (k: string) => Number(t?.[k] ?? 0);
  return { porRol, total: n('total'), activos: n('activos'), inactivos: n('inactivos'), conectados: Number(c?.n ?? 0), pendientes: pend, con2fa: n('con2fa'), bloqueados: n('bloqueados') };
}
