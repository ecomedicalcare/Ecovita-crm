import { CAT_BITACORA, RANGOS_BITACORA, catBitacora, type DatosBitacora, type DetalleBitacora, type FilaBitacora, type FiltrosBitacora, type RangoBitacora } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { segLog, type Peticion } from '../acceso/registro';
import { err, exigirCfg, s, type Quien } from './comun';

/**
 * Bitácora (ver-logs.php + logs-data.php del CRM) sobre la auditoría única de Ecognia (sistema.auditoria): rango con
 * comparación con el período anterior, filtros (persona, módulo, acción, categoría, texto), serie por categoría, módulos y
 * personas más activas, la lista paginada y el detalle con el antes y el después. Es de solo lectura: la auditoría no se
 * borra (el CRM dejaba eliminarla; aquí no, para que sirva de prueba). Exportar queda registrado.
 */
type F = Record<string, unknown>;
const TZ = `'America/Santo_Domingo'`, DIA = `(a.creado_en AT TIME ZONE ${TZ})::date`;
const like = (xs: readonly string[]) => xs.map((x) => `position('${x.replace(/'/g, "''")}' in lower(a.accion)) > 0`).join(' OR ');
const CAT = `CASE WHEN ${like(CAT_BITACORA.critica)} THEN 'critica' WHEN ${like(CAT_BITACORA.seguridad)} THEN 'seguridad' WHEN ${like(CAT_BITACORA.cambio)} THEN 'cambio' WHEN ${like(CAT_BITACORA.consulta)} THEN 'consulta' ELSE 'otro' END`;
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const masDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const fechaOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function filtrosDe(sp: URLSearchParams): FiltrosBitacora {
  const r = s(sp.get('rango')) as RangoBitacora;
  return { rango: r in RANGOS_BITACORA ? r : '7d', desde: s(sp.get('desde')), hasta: s(sp.get('hasta')), usuario: s(sp.get('usuario')), modulo: s(sp.get('modulo')).slice(0, 60),
    accion: s(sp.get('accion')).slice(0, 80), cat: s(sp.get('cat')), q: s(sp.get('q')).trim().slice(0, 100), page: Math.max(1, Math.min(10_000, Number(sp.get('page')) || 1)),
    tras: /^[\d\- :.+]{10,40}\|\d{1,12}$/.test(s(sp.get('tras'))) ? s(sp.get('tras')) : '' };
}
function rangoDe(f: FiltrosBitacora): { desde: string; hasta: string } {
  const hoy = hoyRd();
  switch (f.rango) {
    case 'hoy': return { desde: hoy, hasta: hoy };
    case '30d': return { desde: masDias(hoy, -29), hasta: hoy };
    case '90d': return { desde: masDias(hoy, -89), hasta: hoy };
    case 'mes': return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
    case 'todo': return { desde: '2000-01-01', hasta: hoy };
    case 'custom': if (fechaOk(f.desde) && fechaOk(f.hasta)) return f.desde <= f.hasta ? { desde: f.desde, hasta: f.hasta } : { desde: f.hasta, hasta: f.desde }; return { desde: masDias(hoy, -6), hasta: hoy };
    default: return { desde: masDias(hoy, -6), hasta: hoy };
  }
}
/** WHERE de los filtros (sin el rango) con sus parámetros. */
async function donde(f: FiltrosBitacora) {
  const w = ['a.deleted_at IS NULL'], p: F = {};
  if (/^\d+$/.test(f.usuario)) { w.push('a.usuario_id = :u'); p.u = Number(f.usuario); }
  if (f.modulo) { w.push('a.modulo = :m'); p.m = f.modulo; }
  if (f.accion) { w.push('a.accion = :ac'); p.ac = f.accion; }
  if (['critica', 'seguridad', 'cambio', 'consulta', 'otro'].includes(f.cat)) { w.push(`(${CAT}) = :cat`); p.cat = f.cat; }
  if (f.q) { // Misma expresión que el índice auditoria_texto_trgm (sql/pg/098); las personas se buscan antes, aparte
    p.q = `%${f.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    const uids = (await sel<{ id: number }>('SELECT id::int FROM seguridad.usuarios WHERE nombre ILIKE :q OR usuario ILIKE :q LIMIT 50', { q: p.q })).map((x) => x.id);
    if (uids.length) p.uids = uids;
    w.push(`((coalesce(a.descripcion, '') || ' ' || a.accion || ' ' || a.modulo || ' ' || coalesce(a.ip, '')) ILIKE :q${uids.length ? ' OR a.usuario_id = ANY(:uids::bigint[])' : ''})`);
  }
  return { w: w.join(' AND '), p };
}
const J = 'FROM sistema.auditoria a LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_id';
// Rango por día de Santo Domingo escrito sobre creado_en tal cual, para que use el índice (arq-3, D3)
const entre = (d: string, h: string) => `a.creado_en >= (${d}::date)::timestamp AT TIME ZONE ${TZ} AND a.creado_en < (${h}::date + 1)::timestamp AT TIME ZONE ${TZ}`;
const EN = entre(':desde', ':hasta');
const fila = (r: F): FilaBitacora => ({ id: Number(r.id), fecha: new Date(r.creado_en as string).toISOString(), uid: r.usuario_id == null ? null : Number(r.usuario_id),
  usuario: s(r.nombre) || s(r.usuario) || (r.usuario_id ? `Usuario #${r.usuario_id}` : 'Sistema'), rol: s(r.rol), modulo: s(r.modulo), accion: s(r.accion), descripcion: s(r.descripcion),
  ip: s(r.ip), cat: catBitacora(s(r.accion)), cambios: !!r.cambios });

export async function leerBitacora(q: Quien, sp: URLSearchParams): Promise<DatosBitacora> {
  exigirCfg(q, 'bitacora');
  const f = filtrosDe(sp), { desde, hasta } = rangoDe(f), { w, p } = await donde(f);
  const dias = Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5) + 1, pr = { ...p, desde, hasta };
  const prev = { ...p, desde: masDias(desde, -dias), hasta: masDias(desde, -1) };
  const kq = `SELECT count(*)::int AS total, count(DISTINCT a.usuario_id)::int AS usuarios, count(*) FILTER (WHERE (${CAT}) = 'critica')::int AS criticas,
      count(*) FILTER (WHERE a.accion = 'login')::int AS logins, count(DISTINCT a.ip)::int AS ips ${J} WHERE ${w} AND ${EN}`;
  const fq = `SELECT count(*) FROM seguridad.intentos_acceso WHERE tipo = 'login' AND (creado_en AT TIME ZONE ${TZ})::date BETWEEN :desde::date AND :hasta::date`;
  const [ka, kp] = await Promise.all([uno<F>(kq, pr), f.rango === 'todo' ? Promise.resolve(undefined) : uno<F>(kq, prev)]);
  const [fa, fp] = await Promise.all([num(fq, { desde, hasta }), f.rango === 'todo' ? Promise.resolve(null) : num(fq, { desde: prev.desde, hasta: prev.hasta })]);
  const k = (n: string, v: number, ant: number | null) => [n, { v, delta: ant === null || ant === undefined ? null : ant === 0 ? (v ? 100 : 0) : Math.round(((v - ant) / ant) * 100) }] as const;
  const kpis = Object.fromEntries([...['total', 'usuarios', 'criticas', 'logins', 'ips'].map((n) => k(n, Number(ka?.[n] ?? 0), kp ? Number(kp[n] ?? 0) : null)), k('fallidos', fa, fp)]) as DatosBitacora['kpis'];
  const desdeSerie = f.rango === 'todo' ? masDias(hasta, -89) : desde;
  const por = await sel<F>(`SELECT to_char(${DIA}, 'YYYY-MM-DD') AS d, (${CAT}) AS c, count(*)::int AS n ${J} WHERE ${w} AND ${entre(':d0', ':hasta')} GROUP BY 1, 2`, { ...pr, d0: desdeSerie });
  const serie: DatosBitacora['serie'] = [];
  for (let d = desdeSerie; d <= hasta && serie.length < 120; d = masDias(d, 1)) serie.push({ d, critica: 0, seguridad: 0, cambio: 0, consulta: 0, otro: 0 });
  for (const r of por) { const x = serie.find((y) => y.d === s(r.d)); if (x) x[s(r.c) as 'otro'] += Number(r.n); }
  const [modulos, top, opM, opA, opU, total] = await Promise.all([
    sel<F>(`SELECT a.modulo AS k, count(*)::int AS n ${J} WHERE ${w} AND ${EN} AND coalesce(a.modulo, '') <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, pr),
    sel<F>(`SELECT a.usuario_id::int AS id, coalesce(nullif(u.nombre, ''), u.usuario, 'Sistema') AS nombre, count(*)::int AS n, count(*) FILTER (WHERE (${CAT}) = 'critica')::int AS crit
      ${J} WHERE ${w} AND ${EN} AND a.usuario_id IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 6`, pr),
    sel<F>(`SELECT DISTINCT modulo AS k FROM sistema.auditoria WHERE coalesce(modulo, '') <> '' ORDER BY 1 LIMIT 80`),
    sel<F>(`SELECT accion AS k FROM sistema.auditoria WHERE coalesce(accion, '') <> '' GROUP BY 1 ORDER BY count(*) DESC LIMIT 80`),
    sel<F>(`SELECT id::int, coalesce(nullif(nombre, ''), usuario) AS nombre FROM seguridad.usuarios WHERE deleted_at IS NULL ORDER BY 2 LIMIT 300`),
    num(`SELECT count(*) ${J} WHERE ${w} AND ${EN}`, pr),
  ]);
  const pages = Math.max(1, Math.ceil(total / 25)), page = Math.min(f.page, pages);
  // Página siguiente: por cursor (keyset), sin recorrer las anteriores; un salto a otra página usa OFFSET
  const [tc, ti] = page > 1 && f.tras ? f.tras.split('|') : [];
  const filas = await sel<F>(`SELECT a.id, a.creado_en, a.creado_en::text AS cur, a.usuario_id, u.nombre, u.usuario, u.rol, a.modulo, a.accion, a.descripcion, a.ip,
      (a.antes IS NOT NULL OR a.despues IS NOT NULL) AS cambios ${J} WHERE ${w} AND ${EN}${tc ? ' AND (a.creado_en, a.id) < (:tc::timestamptz, :ti::bigint)' : ''}
    ORDER BY a.creado_en DESC, a.id DESC LIMIT 25${tc ? '' : ' OFFSET :off'}`, { ...pr, off: (page - 1) * 25, tc, ti });
  const items = filas.map(fila), ult = filas.at(-1);
  const sig = page < pages && ult ? `${s(ult.cur)}|${Number(ult.id)}` : '';
  return { rango: { desde, hasta, dias }, kpis, serie, modulos: modulos.map((r) => ({ k: s(r.k), n: Number(r.n) })), top: top.map((r) => ({ id: Number(r.id), nombre: s(r.nombre), n: Number(r.n), crit: Number(r.crit) })),
    opciones: { modulos: opM.map((r) => s(r.k)), acciones: opA.map((r) => s(r.k)), usuarios: opU.map((r) => ({ id: Number(r.id), nombre: s(r.nombre) })) }, items, total, page, pages, sig };
}

export async function detalleBitacora(q: Quien, id: number): Promise<DetalleBitacora> {
  exigirCfg(q, 'bitacora');
  const r = await uno<F>(`SELECT a.*, u.nombre, u.usuario, u.rol, (a.antes IS NOT NULL OR a.despues IS NOT NULL) AS cambios ${J} WHERE a.id = :id AND a.deleted_at IS NULL`, { id });
  if (!r) throw err('Ese registro no existe.', 404, 'no_encontrado');
  return { ...fila(r), agente: s(r.agente), referencia: r.referencia_id == null ? null : Number(r.referencia_id), antes: r.antes ?? null, despues: r.despues ?? null };
}

/** Lo que se exporta (máx. 5 000 filas del filtro actual); la exportación queda en la bitácora. */
export async function exportarBitacora(q: Quien, sp: URLSearchParams, p: Peticion) {
  exigirCfg(q, 'bitacora');
  const f = filtrosDe(sp), { desde, hasta } = rangoDe(f), { w, p: par } = await donde(f);
  const filas = (await sel<F>(`SELECT a.id, a.creado_en, a.usuario_id, u.nombre, u.usuario, u.rol, a.modulo, a.accion, a.descripcion, a.ip, false AS cambios
    ${J} WHERE ${w} AND ${EN} ORDER BY a.creado_en DESC, a.id DESC LIMIT 5000`, { ...par, desde, hasta })).map(fila);
  await segLog('exportar_bitacora', `Exportó ${filas.length} registro(s) de la bitácora (${desde} a ${hasta})`, q.uid, p);
  return { desde, hasta, filas };
}
