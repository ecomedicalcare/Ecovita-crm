import type { RespuestaPerfil, SeguridadExtra, SesionPerfil } from '@ecovita/shared';
import { ej, num, sel } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { politica, requisitosPassword } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { olvidarEstado } from '@/lib/auth/estado';

/**
 * Sesiones, dispositivos de confianza, intentos fallidos y reglas de la organización (tarjetas de la pestaña Seguridad
 * de perfil.php) + cerrar_otras_sesiones, cerrar_sesion_individual, renombrar_sesion, olvidar_dispositivo(s).
 * Las sesiones son las de Ecognia (seguridad.sesiones, una por familia/dispositivo); las del CRM PHP quedan en su base.
 */
const q = async <T extends object>(sql: string, r: Record<string, unknown>): Promise<T[]> => {
  try {
    return await sel<T & Record<string, unknown>>(sql, r);
  } catch (e) {
    console.error('[perfil/sesiones]', (e as Error).message);
    return [];
  }
};
const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sesionesDe(uid: number, familia?: string): Promise<SesionPerfil[]> {
  const pol = await politica();
  const eco = await q<{ familia: string; ip: string | null; user_agent: string | null; inicio: Date; actividad: Date; nombre: string | null }>(
    `SELECT s.familia::text AS familia, max(s.creado_en) AS actividad, min(s.creado_en) AS inicio,
            (array_agg(s.ip ORDER BY s.id DESC))[1] AS ip, (array_agg(s.agente ORDER BY s.id DESC))[1] AS user_agent, n.nombre
       FROM seguridad.sesiones s LEFT JOIN seguridad.sesion_nombres n ON n.familia = s.familia
      WHERE s.usuario_id = :uid AND s.familia IN (
            SELECT familia FROM seguridad.sesiones WHERE usuario_id = :uid AND revocado_en IS NULL AND expira_en > now() AND creado_en >= :desde)
      GROUP BY s.familia, n.nombre ORDER BY actividad DESC`,
    { uid, desde: new Date(Date.now() - pol.inactividadSeg * 1000) },
  );
  return eco
    .map((s) => ({ id: `eco:${s.familia}`, nombre: s.nombre, userAgent: s.user_agent ?? '', ip: s.ip ?? '', ubicacion: null, inicio: iso(s.inicio), actividad: iso(s.actividad), actual: s.familia === familia }))
    .sort((a, b) => Number(b.actual) - Number(a.actual) || (b.actividad ?? '').localeCompare(a.actividad ?? ''));
}

/** auth_limite_sesiones(): superadmin sin límite; si no, max_sesiones del usuario o seg_sesiones_default. */
async function limiteDe(uid: number, rol: string): Promise<number> {
  if (rol === 'superadmin') return 0;
  const defecto = await cfgNum('seg_sesiones_default', 0, 0, 10);
  const [f] = await q<{ m: number | null }>('SELECT max_sesiones AS m FROM seguridad.usuarios WHERE id = :uid', { uid });
  return f && f.m !== null ? Math.max(0, Number(f.m)) : defecto;
}

const NIVEL_2FA: Record<string, string> = { ninguno: 'no', superadmin: 'superadministrador', administradores: 'administradores', todos: 'todos' };

export async function seguridadExtra(uid: number, rol: string, familia?: string): Promise<SeguridadExtra> {
  const pol = await politica();
  const [sesiones, dispositivos, intentos, cuenta] = await Promise.all([
    sesionesDe(uid, familia),
    q<{ id: number; device_name: string | null; ip_address: string | null; expires_at: Date }>(
      'SELECT id, nombre AS device_name, ip AS ip_address, vence_en AS expires_at FROM seguridad.dispositivos_confianza WHERE usuario_id = :uid AND vence_en > now() ORDER BY creado_en DESC LIMIT 20',
      { uid },
    ),
    q<{ motivo: string; ip_address: string | null; fecha_intento: Date }>(
      "SELECT ip AS ip_address, motivo, creado_en AS fecha_intento FROM seguridad.intentos_acceso WHERE usuario_id = :uid AND tipo = 'login' ORDER BY creado_en DESC LIMIT 10",
      { uid },
    ),
    q<{ b: Date | null }>('SELECT bloqueado_hasta AS b FROM seguridad.usuarios WHERE id = :uid', { uid }),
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
    return await ej(sql, r);
  } catch {
    return 0;
  }
};
const otraFamilia = (familia?: string) => (familia && UUID.test(familia) ? ' AND familia <> :fam::uuid' : '');

export async function cerrarOtras(uid: number, familia: string | undefined, p: Peticion): Promise<RespuestaPerfil> {
  const r = { uid, fam: familia };
  const n = await num(`SELECT count(DISTINCT familia) FROM seguridad.sesiones WHERE usuario_id = :uid AND revocado_en IS NULL${otraFamilia(familia)}`, r).catch(() => 0);
  await ejecutar(`UPDATE seguridad.sesiones SET revocado_en = now() WHERE usuario_id = :uid AND revocado_en IS NULL${otraFamilia(familia)}`, r);
  olvidarEstado(uid);
  await segLog('cerrar_sesiones', `Cerró ${n} sesión(es) propia(s) en otros dispositivos`, uid, p);
  return { success: true, mensaje: `${n} sesión(es) cerrada(s) en otros dispositivos.` };
}

export async function cerrarUna(uid: number, id: string, familia: string | undefined, p: Peticion): Promise<RespuestaPerfil> {
  const [tipo, clave] = [id.slice(0, 4), id.slice(4)];
  let n = 0;
  if (tipo === 'eco:' && UUID.test(clave) && clave !== familia) {
    n = await ejecutar('UPDATE seguridad.sesiones SET revocado_en = now() WHERE familia = :fam::uuid AND usuario_id = :uid AND revocado_en IS NULL', { fam: clave, uid });
  }
  olvidarEstado(uid);
  if (n > 0) await segLog('cerrar_sesion', 'Cerró una de sus sesiones en otro dispositivo', uid, p);
  return n > 0 ? { success: true, mensaje: 'Sesión cerrada.' } : { success: false, error: 'No se pudo cerrar esa sesión.' };
}

export async function renombrar(uid: number, id: string, nombreCrudo: string): Promise<RespuestaPerfil> {
  const nombre = nombreCrudo.replace(/<[^>]*>/g, '').trim().slice(0, 80);
  const [tipo, clave] = [id.slice(0, 4), id.slice(4)];
  if (tipo === 'eco:' && UUID.test(clave)) {
    const mia = await q('SELECT 1 FROM seguridad.sesiones WHERE familia = :fam::uuid AND usuario_id = :uid LIMIT 1', { fam: clave, uid });
    if (!mia.length) return { success: false, error: 'No se encontró esa sesión.' };
    if (nombre) {
      await ejecutar(
        `INSERT INTO seguridad.sesion_nombres (familia, usuario_id, nombre) VALUES (:fam::uuid, :uid, :n)
         ON CONFLICT (familia) DO UPDATE SET nombre = EXCLUDED.nombre, actualizado_en = now()`,
        { fam: clave, uid, n: nombre },
      );
    } else await ejecutar('DELETE FROM seguridad.sesion_nombres WHERE familia = :fam::uuid AND usuario_id = :uid', { fam: clave, uid });
  } else return { success: false, error: 'No se encontró esa sesión.' };
  return { success: true, mensaje: 'Sesión actualizada.' };
}

export async function olvidarDispositivo(uid: number, id: number | null, p: Peticion): Promise<RespuestaPerfil> {
  if (id === null) {
    const n = await ejecutar('DELETE FROM seguridad.dispositivos_confianza WHERE usuario_id = :uid', { uid });
    await segLog('olvidar_dispositivos', 'Quitó todos sus dispositivos de confianza', uid, p);
    return { success: true, mensaje: `${n} dispositivo(s) de confianza eliminados.` };
  }
  const n = await ejecutar('DELETE FROM seguridad.dispositivos_confianza WHERE id = :id AND usuario_id = :uid', { id, uid });
  if (n) await segLog('olvidar_dispositivo', 'Quitó un dispositivo de confianza', uid, p);
  return n ? { success: true, mensaje: 'Ese dispositivo volverá a pedir el código de verificación.' } : { success: false, error: 'No se encontró ese dispositivo.' };
}
