import type { MonitorSeg } from '@ecovita/shared';
import { ej, num, sel, uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { olvidarEstado } from '@/lib/auth/estado';
import { dosFaRequerido, politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { cerrarSesionesUsuario, desbloquear } from '../perfil/admin';
import { err, exigirCfg, s, type Quien } from './comun';

/**
 * Monitor de seguridad (seguridad-monitor.php del CRM, solo superadministrador): KPIs, ingresos y fallos de 14 días,
 * cuentas bloqueadas, intentos recientes (lo escrito que no es una cuenta se enmascara), redes con más fallos y las
 * sesiones activas de Ecognia. Acciones: desbloquear, cerrar una sesión (no la tuya) o todas las de una persona.
 */
type F = Record<string, unknown>;
const MOTIVO: Record<string, string> = { password_incorrecta: 'Contraseña incorrecta', usuario_no_existe: 'Usuario inexistente', cuenta_bloqueada: 'Cuenta bloqueada',
  cuenta_inactiva: 'Cuenta inactiva', '2fa_incorrecto': 'Código 2FA incorrecto', red_frenada: 'Red frenada' };
const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : '');
const DIA = `(creado_en AT TIME ZONE 'America/Santo_Domingo')::date`;
function equipo(ua: string) {
  return { ico: /(ipad|tablet)/i.test(ua) ? 'tablet' : /(android|iphone|mobile)/i.test(ua) ? 'smartphone' : 'monitor',
    nav: /edg\//i.test(ua) ? 'Edge' : /firefox/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Navegador' };
}

export async function monitorSeg(q: Quien): Promise<MonitorSeg> {
  exigirCfg(q, 'seguridad');
  const pol = await politica();
  const fallos = new Map((await sel<F>(`SELECT to_char(${DIA}, 'YYYY-MM-DD') AS d, count(*)::int AS n FROM seguridad.intentos_acceso WHERE tipo = 'login' AND creado_en >= now() - interval '14 days' GROUP BY 1`)).map((r) => [s(r.d), Number(r.n)]));
  const ok = new Map((await sel<F>(`SELECT to_char(${DIA}, 'YYYY-MM-DD') AS d, count(*)::int AS n FROM sistema.auditoria WHERE accion = 'login' AND creado_en >= now() - interval '14 days' GROUP BY 1`)).map((r) => [s(r.d), Number(r.n)]));
  const serie = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - 4 * 3600_000 - (13 - i) * 864e5).toISOString().slice(0, 10);
    return { d, fallos: fallos.get(d) ?? 0, ingresos: ok.get(d) ?? 0 };
  });
  const intentos = (await sel<F>(`SELECT f.usuario_intentado AS u, f.ip, f.motivo, f.creado_en AS fecha, us.nombre FROM seguridad.intentos_acceso f
      LEFT JOIN seguridad.usuarios us ON us.id = f.usuario_id WHERE f.tipo = 'login' ORDER BY f.creado_en DESC LIMIT 12`)).map((r) => {
    const u = s(r.u);
    return { usuario: r.nombre ? u.slice(0, 60) : `${u.slice(0, 2)}••• (${u.length})`, nombre: (r.nombre as string) || null, ip: s(r.ip), motivo: MOTIVO[s(r.motivo)] ?? s(r.motivo), fecha: iso(r.fecha) };
  });
  const redes = await Promise.all((await sel<F>(`SELECT ip, count(*)::int AS n, max(creado_en) AS ultimo, count(DISTINCT usuario_intentado)::int AS cuentas FROM seguridad.intentos_acceso
      WHERE tipo = 'login' AND creado_en >= now() - interval '24 hours' AND ip IS NOT NULL GROUP BY ip ORDER BY n DESC LIMIT 6`)).map(async (r) => ({
    ip: s(r.ip), n: Number(r.n), cuentas: Number(r.cuentas), ultimo: iso(r.ultimo),
    frenada: (await num(`SELECT count(*) FROM seguridad.intentos_acceso WHERE tipo = 'login' AND ip = :ip AND creado_en >= now() - interval '15 minutes'`, { ip: r.ip })) >= pol.ipMaxIntentos })));
  const bloqueadas = (await sel<F>(`SELECT id::int, usuario, coalesce(nullif(nombre, ''), usuario) AS nombre, intentos_fallidos::int AS n, bloqueado_hasta FROM seguridad.usuarios
      WHERE deleted_at IS NULL AND bloqueado_hasta > now() ORDER BY bloqueado_hasta DESC`)).map((r) => ({ id: Number(r.id), nombre: s(r.nombre), usuario: s(r.usuario), hasta: iso(r.bloqueado_hasta), intentos: Number(r.n) }));
  const sesiones = (await sel<F>(`SELECT x.familia::text AS f, x.usuario_id::int AS uid, x.inicio, x.actividad, x.ip, x.agente, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre, u.rol, coalesce(u.dosfa_activo, false) AS dosfa
      FROM (SELECT familia, usuario_id, min(creado_en) AS inicio, max(creado_en) AS actividad, (array_agg(ip ORDER BY id DESC))[1] AS ip, (array_agg(agente ORDER BY id DESC))[1] AS agente
              FROM seguridad.sesiones GROUP BY familia, usuario_id
             HAVING bool_or(revocado_en IS NULL AND expira_en > now()) AND max(creado_en) >= now() - make_interval(secs => :seg)) x
      JOIN seguridad.usuarios u ON u.id = x.usuario_id ORDER BY x.actividad DESC LIMIT 30`, { seg: pol.inactividadSeg })).map((r) => {
    const e = equipo(s(r.agente));
    return { id: s(r.f), uid: Number(r.uid), nombre: s(r.nombre), rol: s(r.rol), ip: s(r.ip), equipo: e.nav, ico: e.ico, inicio: iso(r.inicio), actividad: iso(r.actividad), actual: s(r.f) === s(q.claims.fam), dosfa: !!r.dosfa };
  });
  const u = await uno<F>(`SELECT count(*) FILTER (WHERE activo)::int AS a, count(*) FILTER (WHERE activo AND dosfa_activo)::int AS d,
      count(*) FILTER (WHERE origen = 'registro' AND aprobado_en IS NULL AND email_verificado_en IS NOT NULL)::int AS p FROM seguridad.usuarios WHERE deleted_at IS NULL`);
  const sin2fa = (await sel<F>(`SELECT coalesce(nullif(nombre, ''), usuario) AS n, rol FROM seguridad.usuarios WHERE deleted_at IS NULL AND activo AND NOT coalesce(dosfa_activo, false)`))
    .filter((r) => dosFaRequerido(pol, s(r.rol))).map((r) => s(r.n)).slice(0, 8);
  return {
    ahora: new Date().toISOString(), inactividadMin: Math.round(pol.inactividadSeg / 60), sin2faExigido: sin2fa, faltaClave2fa: !env().DOSFA_CLAVE, serie, intentos, redes, bloqueadas, sesiones,
    kpi: { fallos24: await num(`SELECT count(*) FROM seguridad.intentos_acceso WHERE tipo = 'login' AND creado_en >= now() - interval '24 hours'`),
      fallosPrev: await num(`SELECT count(*) FROM seguridad.intentos_acceso WHERE tipo = 'login' AND creado_en >= now() - interval '48 hours' AND creado_en < now() - interval '24 hours'`),
      bloqueadas: bloqueadas.length, conectados: new Set(sesiones.map((x) => x.uid)).size, sesiones: sesiones.length, con2fa: Number(u?.d ?? 0), activos: Number(u?.a ?? 0), pendientes: Number(u?.p ?? 0) },
  };
}

/** desbloquear · cerrar_sesion (una familia que no sea la tuya) · cerrar_sesiones_usuario (no tú) · cerrar_todas (menos la tuya). */
export async function accionSeg(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'seguridad');
  const a = s(i.accion), id = Number(i.id) || 0;
  if (a === 'desbloquear') return desbloquear(q.uid, id, p);
  if (a === 'cerrar_sesiones_usuario') {
    if (id === q.uid) throw err('Para tus propias sesiones usa tu perfil.');
    return cerrarSesionesUsuario(q.uid, id, p);
  }
  if (a === 'cerrar_todas') {
    // N6-09: en una emergencia, todos fuera menos quien lo pide; también los dispositivos que se saltan el segundo paso
    const n = await ej('UPDATE seguridad.sesiones SET revocado_en = now() WHERE revocado_en IS NULL AND expira_en > now() AND familia::text <> :f', { f: s(q.claims.fam) });
    await ej('DELETE FROM seguridad.dispositivos_confianza', {});
    olvidarEstado();
    await segLog('cerrar_todas_sesiones', `Cerró todas las sesiones de Ecognia (${n}) y olvidó los dispositivos de confianza`, q.uid, p);
    return { success: true, mensaje: 'Todas las demás sesiones se cerraron. Cada persona tendrá que entrar otra vez.' };
  }
  if (a === 'cerrar_sesion') {
    const f = s(i.id);
    if (!/^[0-9a-f-]{36}$/i.test(f) || f === s(q.claims.fam)) throw err('Esa sesión ya no existe o es la tuya actual.');
    const r = await uno<F>('SELECT usuario_id::int AS uid FROM seguridad.sesiones WHERE familia = :f::uuid LIMIT 1', { f });
    if (!r) throw err('Esa sesión ya no existe.');
    await ej('UPDATE seguridad.sesiones SET revocado_en = now() WHERE familia = :f::uuid AND revocado_en IS NULL', { f });
    olvidarEstado(Number(r.uid));
    await segLog('cerrar_sesion', 'El superadministrador cerró una de sus sesiones desde el monitor de seguridad', Number(r.uid), p);
    return { success: true, mensaje: 'Sesión cerrada.' };
  }
  throw err('Acción no válida.');
}
