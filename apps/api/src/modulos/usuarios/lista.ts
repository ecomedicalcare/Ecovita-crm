import type { FilaUsuario, StatsUsuarios } from '@ecovita/shared';
import { sel as pgSel } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { dosFaRequerido, politica } from '../acceso/politica';
import { medicosDeUsuarios } from '../medicos/vinculo';

/**
 * Lista y pulso de Gestión de usuarios = obtenerUsuarios + obtenerEstadisticasUsuarios de funciones-usuarios.php.
 * Las solicitudes del registro público sin aprobar no salen en la lista (van en «Solicitudes»). Sin secretos.
 */
/** Auditoría etapa 1 #9: los errores de la base suben (500 registrado), no se muestran como «sin usuarios». */
const sel = <T extends object>(sql: string, r: Record<string, unknown> = {}) => pgSel<T & Record<string, unknown>>(sql, r) as Promise<T[]>;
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

/** Sesión de Ecognia viva: sin revocar, sin vencer y usada dentro del tiempo de inactividad. */
const VIVA = 'j.revocado_en IS NULL AND j.expira_en > now() AND j.creado_en >= :desde';
const ventana = async () => ({ desde: new Date(Date.now() - (await politica()).inactividadSeg * 1000) });

/** Filtro de la vista: usuarios (sin solicitudes pendientes ni papelera) o solo las solicitudes. */
function filtroVista(vista: 'usuarios' | 'solicitudes', a = 'u.') {
  // coalesce: sin «origen» anotado, NOT (NULL) escondía a la persona de la lista (con-6)
  const pend = `(coalesce(${a}origen, '') = 'registro' AND ${a}aprobado_en IS NULL)`;
  return ` AND ${a}deleted_at IS NULL AND ${vista === 'solicitudes' ? '' : 'NOT '}${pend}`;
}

export async function listarUsuarios(f: FiltrosUsuarios): Promise<FilaUsuario[]> {
  let where = `WHERE true${filtroVista(f.vista ?? 'usuarios')}`;
  const r: Record<string, unknown> = {};
  if (f.rol && ['superadmin', 'admin', 'editor', 'visor'].includes(f.rol)) (where += ' AND u.rol = :rol'), (r.rol = f.rol);
  if (f.estado === '0' || f.estado === '1') (where += ' AND u.activo = :act'), (r.act = f.estado === '1');
  if (f.q) (where += ' AND (u.usuario ILIKE :q OR u.nombre ILIKE :q OR u.email ILIKE :q)'), (r.q = `%${f.q.slice(0, 80)}%`);
  Object.assign(r, await ventana());
  const filas = await sel<Fila>(
    `SELECT u.id, u.usuario AS username, u.email, u.nombre AS nombre_completo, u.rol, u.activo::int AS is_active, u.dosfa_activo::int AS two_factor_enabled,
            u.bloqueado_hasta, u.intentos_fallidos, u.requiere_cambio_password::int AS requiere_cambio_password, u.creado_en AS creado,
            u.telefono, u.foto AS foto_perfil, u.ultimo_acceso, u.origen, u.email_verificado_en, u.max_sesiones, u.solicitud_nota,
            (coalesce(u.google_id, '') <> '')::int AS google,
            (SELECT count(DISTINCT j.familia) FROM seguridad.sesiones j WHERE j.usuario_id = u.id AND ${VIVA}) AS sesiones,
            (SELECT max(j.creado_en) FROM seguridad.sesiones j WHERE j.usuario_id = u.id AND ${VIVA}) AS actividad,
            c.nombre AS creado_por_nombre
       FROM seguridad.usuarios u LEFT JOIN seguridad.usuarios c ON c.id = u.creado_por
       ${where} ORDER BY u.creado_en DESC, u.id DESC`,
    r,
  );
  const medicos = await medicosDeUsuarios(filas.map((x) => Number(x.id)));
  const pol = await politica();
  const defecto = await cfgNum('seg_sesiones_default', 0, 0, 10);
  const lista = filas.map((u): FilaUsuario => {
    const bloq = !!u.bloqueado_hasta && new Date(u.bloqueado_hasta).getTime() > Date.now();
    return {
      id: Number(u.id), username: u.username, email: u.email, nombre: u.nombre_completo ?? '', telefono: u.telefono ?? '', rol: u.rol,
      activo: Number(u.is_active) === 1, foto: u.foto_perfil ?? '', creado: iso(u.creado), creadoPor: u.creado_por_nombre,
      ultimoAcceso: iso(u.ultimo_acceso), actividad: iso(u.actividad), sesiones: Number(u.sesiones ?? 0), dosfa: Number(u.two_factor_enabled) === 1,
      dosfaExigida: dosFaRequerido(pol, u.rol), bloqueado: bloq, intentos: Number(u.intentos_fallidos ?? 0),
      cambioPendiente: Number(u.requiere_cambio_password) === 1, google: Number(u.google) === 1, medico: medicos.get(Number(u.id)) ?? null,
      invitacionPendiente: u.origen === 'invitacion' && !u.email_verificado_en,
      verificado: !!u.email_verificado_en,
      nota: u.solicitud_nota ?? '',
      limite: u.rol === 'superadmin' ? 0 : u.max_sesiones !== null && u.max_sesiones !== undefined ? Number(u.max_sesiones) : defecto,
    };
  });
  return f.estado === 'bloqueado' ? lista.filter((u) => u.bloqueado) : lista;
}

export async function statsUsuarios(): Promise<StatsUsuarios> {
  const filtro = filtroVista('usuarios', '');
  const porRol = Object.fromEntries(
    (await sel<{ rol: string; n: number }>(`SELECT rol, count(*) AS n FROM seguridad.usuarios WHERE activo${filtro} GROUP BY rol`)).map((x) => [x.rol, Number(x.n)]),
  );
  const [t] = await sel<Record<string, number | null>>(
    `SELECT count(*) AS total, count(*) FILTER (WHERE activo) AS activos, count(*) FILTER (WHERE NOT activo) AS inactivos,
            count(*) FILTER (WHERE activo AND dosfa_activo) AS con2fa, count(*) FILTER (WHERE bloqueado_hasta > now()) AS bloqueados
       FROM seguridad.usuarios WHERE true${filtro}`,
  );
  // Conectados en los últimos 15 minutos (sesiones de Ecognia renovadas en ese lapso)
  const [c] = await sel<{ n: number }>(
    "SELECT count(DISTINCT usuario_id) AS n FROM seguridad.sesiones WHERE revocado_en IS NULL AND creado_en >= now() - interval '15 minutes'",
  );
  const pend = Number((await sel<{ n: number }>("SELECT count(*) AS n FROM seguridad.usuarios WHERE origen = 'registro' AND aprobado_en IS NULL AND deleted_at IS NULL"))[0]?.n ?? 0);
  const n = (k: string) => Number(t?.[k] ?? 0);
  return { porRol, total: n('total'), activos: n('activos'), inactivos: n('inactivos'), conectados: Number(c?.n ?? 0), pendientes: pend, con2fa: n('con2fa'), bloqueados: n('bloqueados') };
}
