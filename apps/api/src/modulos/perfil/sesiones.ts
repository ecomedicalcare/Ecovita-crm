import { QueryTypes } from 'sequelize';
import type { RespuestaPerfil, SeguridadExtra, SesionPerfil } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { cfgNum } from '../acceso/config';
import { politica, requisitosPassword } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';

/**
 * Sesiones, dispositivos de confianza, intentos fallidos y reglas de la organización (tarjetas de la pestaña Seguridad
 * de perfil.php) + cerrar_otras_sesiones, cerrar_sesion_individual, renombrar_sesion, olvidar_dispositivo(s).
 * Las sesiones son las del CRM PHP (sesiones_activas) y las de Ecognia (jwt_sesiones, una por familia/dispositivo).
 */
const q = async <T extends object>(sql: string, r: Record<string, unknown>): Promise<T[]> => {
  try {
    return await sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r });
  } catch (e) {
    console.error('[perfil/sesiones]', (e as Error).message);
    return []; // tabla ausente
  }
};
const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);

let tablaNombres = false;
async function asegurarNombres() {
  if (tablaNombres) return;
  await sequelize().query(`CREATE TABLE IF NOT EXISTS jwt_sesiones_nombres (
      familia CHAR(36) NOT NULL PRIMARY KEY, admin_user_id INT NOT NULL, nombre VARCHAR(80) NOT NULL,
      actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, KEY ix_jwt_sesiones_nombres_usuario (admin_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  tablaNombres = true;
}

export async function sesionesDe(uid: number, familia?: string): Promise<SesionPerfil[]> {
  const pol = await politica();
  const crm = await q<{ id: number; nombre_personalizado: string | null; user_agent: string | null; ip_address: string | null; ubicacion_cache: string | null; fecha_inicio: Date; fecha_actividad: Date }>(
    'SELECT * FROM sesiones_activas WHERE admin_user_id = :uid ORDER BY fecha_actividad DESC',
    { uid },
  );
  await asegurarNombres().catch(() => undefined);
  // Las fechas de jwt_sesiones se guardan con la zona de la conexión (-04:00): se compara con fechas de aquí, no con NOW()
  const eco = await q<{ familia: string; ip: string | null; user_agent: string | null; inicio: Date; actividad: Date }>(
    `SELECT familia, MAX(creado_en) AS actividad, MIN(creado_en) AS inicio,
            SUBSTRING_INDEX(GROUP_CONCAT(ip ORDER BY id DESC), ',', 1) AS ip,
            SUBSTRING_INDEX(GROUP_CONCAT(user_agent ORDER BY id DESC SEPARATOR '\\n'), '\\n', 1) AS user_agent
       FROM jwt_sesiones
      WHERE admin_user_id = :uid AND familia IN (
            SELECT familia FROM jwt_sesiones WHERE admin_user_id = :uid AND revocado_en IS NULL AND expira_en > :ahora AND creado_en >= :desde)
      GROUP BY familia ORDER BY actividad DESC`,
    { uid, ahora: fechaBd(new Date()), desde: fechaBd(new Date(Date.now() - pol.inactividadSeg * 1000)) },
  );
  const nombres = new Map(
    eco.length
      ? (await q<{ familia: string; nombre: string }>('SELECT familia, nombre FROM jwt_sesiones_nombres WHERE admin_user_id = :uid', { uid })).map((n) => [n.familia, n.nombre])
      : [],
  );
  return [
    ...eco.map((s) => ({ id: `eco:${s.familia}`, nombre: nombres.get(s.familia) ?? null, userAgent: s.user_agent ?? '', ip: s.ip ?? '', ubicacion: null, inicio: iso(s.inicio), actividad: iso(s.actividad), actual: s.familia === familia })),
    ...crm.map((s) => ({ id: `crm:${s.id}`, nombre: s.nombre_personalizado, userAgent: s.user_agent ?? '', ip: s.ip_address ?? '', ubicacion: s.ubicacion_cache ?? null, inicio: iso(s.fecha_inicio), actividad: iso(s.fecha_actividad), actual: false })),
  ].sort((a, b) => Number(b.actual) - Number(a.actual) || (b.actividad ?? '').localeCompare(a.actividad ?? ''));
}

/** auth_limite_sesiones(): superadmin sin límite; si no, max_sesiones del usuario o seg_sesiones_default. */
async function limiteDe(uid: number, rol: string): Promise<number> {
  if (rol === 'superadmin') return 0;
  const defecto = await cfgNum('seg_sesiones_default', 0, 0, 10);
  if (!(await columnaExiste('admin_users', 'max_sesiones'))) return defecto;
  const [f] = await q<{ m: number | null }>('SELECT max_sesiones AS m FROM admin_users WHERE id = :uid', { uid });
  return f && f.m !== null ? Math.max(0, Number(f.m)) : defecto;
}

const NIVEL_2FA: Record<string, string> = { ninguno: 'no', superadmin: 'superadministrador', administradores: 'administradores', todos: 'todos' };

export async function seguridadExtra(uid: number, rol: string, familia?: string): Promise<SeguridadExtra> {
  const pol = await politica();
  const [sesiones, dispositivos, intentos, cuenta] = await Promise.all([
    sesionesDe(uid, familia),
    q<{ id: number; device_name: string | null; ip_address: string | null; expires_at: Date }>(
      'SELECT id, device_name, ip_address, expires_at FROM dispositivos_confianza WHERE admin_user_id = :uid AND expires_at > NOW() ORDER BY created_at DESC LIMIT 20',
      { uid },
    ),
    q<{ motivo: string; ip_address: string | null; fecha_intento: Date }>(
      'SELECT ip_address, motivo, fecha_intento FROM login_intentos_fallidos WHERE admin_user_id = :uid ORDER BY fecha_intento DESC LIMIT 10',
      { uid },
    ),
    q<{ b: Date | null }>('SELECT bloqueado_hasta AS b FROM admin_users WHERE id = :uid', { uid }),
  ]);
  const b = cuenta[0]?.b ?? null;
  return {
    sesiones,
    dispositivos: dispositivos.map((d) => ({ id: d.id, nombre: d.device_name ?? '', ip: d.ip_address ?? '', hasta: iso(d.expires_at)! })),
    intentos: intentos.map((i) => ({ motivo: i.motivo, ip: i.ip_address ?? '', fecha: iso(i.fecha_intento)! })),
    limite: await limiteDe(uid, rol),
    confianzaDias: pol.confianzaDias,
    bloqueadaHasta: b && new Date(b).getTime() > Date.now() ? iso(b) : null,
    reglas: [
      ...Object.values(requisitosPassword(pol)).map((r) => r[0]),
      `Bloqueo de ${Math.round(pol.bloqueoSeg / 60)} min tras ${pol.maxIntentos} intentos fallidos`,
      `2FA obligatoria: ${NIVEL_2FA[pol.dosFaObligatorio] ?? 'no'}`,
      `Sesión máxima de ${pol.sesionMaxHoras} h${pol.pwdVenceDias > 0 ? ` · contraseña vence cada ${pol.pwdVenceDias} días` : ''}`,
    ],
  };
}

const ejecutar = async (sql: string, r: Record<string, unknown>): Promise<number> => {
  try {
    const [, meta] = (await sequelize().query(sql, { replacements: r })) as [unknown, { affectedRows?: number } | number];
    return typeof meta === 'number' ? meta : (meta?.affectedRows ?? 0);
  } catch {
    return 0;
  }
};

export async function cerrarOtras(uid: number, familia: string | undefined, p: Peticion): Promise<RespuestaPerfil> {
  const n =
    (await ejecutar('DELETE FROM sesiones_activas WHERE admin_user_id = :uid', { uid })) +
    (await q<{ n: number }>(
      'SELECT COUNT(DISTINCT familia) AS n FROM jwt_sesiones WHERE admin_user_id = :uid AND revocado_en IS NULL AND familia <> :fam',
      { uid, fam: familia ?? '' },
    ).then((f) => Number(f[0]?.n ?? 0)));
  await ejecutar('UPDATE jwt_sesiones SET revocado_en = NOW() WHERE admin_user_id = :uid AND revocado_en IS NULL AND familia <> :fam', { uid, fam: familia ?? '' });
  await segLog('cerrar_sesiones', `Cerró ${n} sesión(es) propia(s) en otros dispositivos`, uid, p);
  return { success: true, mensaje: `${n} sesión(es) cerrada(s) en otros dispositivos.` };
}

export async function cerrarUna(uid: number, id: string, familia: string | undefined, p: Peticion): Promise<RespuestaPerfil> {
  const [tipo, clave] = [id.slice(0, 4), id.slice(4)];
  let n = 0;
  if (tipo === 'crm:' && /^\d+$/.test(clave)) n = await ejecutar('DELETE FROM sesiones_activas WHERE id = :id AND admin_user_id = :uid', { id: Number(clave), uid });
  else if (tipo === 'eco:' && clave && clave !== familia) {
    n = await ejecutar('UPDATE jwt_sesiones SET revocado_en = NOW() WHERE familia = :fam AND admin_user_id = :uid AND revocado_en IS NULL', { fam: clave, uid });
  }
  if (n > 0) await segLog('cerrar_sesion', 'Cerró una de sus sesiones en otro dispositivo', uid, p);
  return n > 0 ? { success: true, mensaje: 'Sesión cerrada.' } : { success: false, error: 'No se pudo cerrar esa sesión.' };
}

export async function renombrar(uid: number, id: string, nombreCrudo: string): Promise<RespuestaPerfil> {
  const nombre = nombreCrudo.replace(/<[^>]*>/g, '').trim().slice(0, 80);
  const [tipo, clave] = [id.slice(0, 4), id.slice(4)];
  if (tipo === 'crm:' && /^\d+$/.test(clave)) {
    await ejecutar('UPDATE sesiones_activas SET nombre_personalizado = :n WHERE id = :id AND admin_user_id = :uid', { n: nombre || null, id: Number(clave), uid });
  } else if (tipo === 'eco:' && clave) {
    await asegurarNombres();
    const mia = await q('SELECT 1 FROM jwt_sesiones WHERE familia = :fam AND admin_user_id = :uid LIMIT 1', { fam: clave, uid });
    if (!mia.length) return { success: false, error: 'No se encontró esa sesión.' };
    if (nombre) {
      await ejecutar('INSERT INTO jwt_sesiones_nombres (familia, admin_user_id, nombre) VALUES (:fam, :uid, :n) ON DUPLICATE KEY UPDATE nombre = :n', { fam: clave, uid, n: nombre });
    } else await ejecutar('DELETE FROM jwt_sesiones_nombres WHERE familia = :fam AND admin_user_id = :uid', { fam: clave, uid });
  } else return { success: false, error: 'No se encontró esa sesión.' };
  return { success: true, mensaje: 'Sesión actualizada.' };
}

export async function olvidarDispositivo(uid: number, id: number | null, p: Peticion): Promise<RespuestaPerfil> {
  if (id === null) {
    const n = await ejecutar('DELETE FROM dispositivos_confianza WHERE admin_user_id = :uid', { uid });
    await segLog('olvidar_dispositivos', 'Quitó todos sus dispositivos de confianza', uid, p);
    return { success: true, mensaje: `${n} dispositivo(s) de confianza eliminados.` };
  }
  const n = await ejecutar('DELETE FROM dispositivos_confianza WHERE id = :id AND admin_user_id = :uid', { id, uid });
  if (n) await segLog('olvidar_dispositivo', 'Quitó un dispositivo de confianza', uid, p);
  return n ? { success: true, mensaje: 'Ese dispositivo volverá a pedir el código de verificación.' } : { success: false, error: 'No se encontró ese dispositivo.' };
}
