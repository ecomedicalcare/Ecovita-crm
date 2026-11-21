import { ej, num, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, log, puede, s, type Entrada, type Quien } from '../comun';
import { DEF, leerAjustes, normalizar, ponerCfg, type Purga } from './ajustes';

/**
 * Retención (pacsPurga* del CRM): estudios viejos a la PAPELERA (nunca borrado definitivo) por fecha de firma o de
 * estudio; opcionalmente cancelados y sin informe. Nunca toca urgentes abiertos, estudios en proceso ni —si se pide— el
 * último estudio de cada paciente. Vista previa sin mover nada, ejecutar un lote ahora y la automática (una vez al día).
 */
type F = Record<string, unknown>;
const P = 'puede_cfg_pacs';
const J = 'FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id LEFT JOIN LATERAL (SELECT estado_informe, firmado_en FROM pacs.informes x WHERE x.estudio_id = pe.id AND x.deleted_at IS NULL ORDER BY x.id DESC LIMIT 1) pi ON true';

function donde(r: Purga) {
  const corte = `now() - make_interval(months => ${r.meses})`, ref = r.base === 'estudio' ? 'pe.fecha_solicitud' : 'pi.firmado_en';
  const o = [`(pi.estado_informe = 'final' AND pi.firmado_en IS NOT NULL AND ${ref} < ${corte})`];
  if (r.cancelados) o.push(`(pe.estado = 'cancelado' AND pe.fecha_solicitud < ${corte})`);
  if (r.sin_inf) o.push(`((pi.estado_informe IS NULL OR pi.estado_informe <> 'final') AND pe.estado NOT IN ('cancelado', 'en_proceso') AND pe.fecha_solicitud < ${corte})`);
  const w = ['pe.deleted_at IS NULL', `(${o.join(' OR ')})`, "NOT (coalesce(pe.urgente, false) AND pe.estado NOT IN ('entregado', 'cancelado'))", "pe.estado <> 'en_proceso'"];
  if (r.proteger) w.push('pe.id <> (SELECT x.id FROM pacs.estudios x WHERE x.paciente_id = pe.paciente_id AND x.deleted_at IS NULL ORDER BY x.fecha_solicitud DESC NULLS LAST, x.id DESC LIMIT 1)');
  return { w: w.join(' AND '), ref: `coalesce(${ref}, pe.fecha_solicitud)` };
}

export async function vistaPrevia(q: Quien, sp: URLSearchParams) {
  exigir(puede(q, P), 'No tienes permiso para la retención de PACS.');
  const base = await leerAjustes();
  for (const k of Object.keys(DEF)) { const v = sp.get(k); if (v !== null) base[k] = v; }
  const r = normalizar(base), { w, ref } = donde(r);
  const t = await uno<F>(`SELECT count(*)::int AS n, coalesce(sum(pe.total_imagenes), 0)::int AS img, to_char(min(${ref}), 'YYYY-MM-DD') AS desde, to_char(max(${ref}), 'YYYY-MM-DD') AS hasta ${J} WHERE ${w}`);
  const anios = await sel<F>(`SELECT extract(year FROM ${ref})::int AS a, count(*)::int AS n ${J} WHERE ${w} GROUP BY 1 ORDER BY 1`);
  const filas = await sel<F>(`SELECT pe.id::int, pe.numero_estudio AS numero, pe.modalidad, coalesce(pe.tipo_estudio, '') AS tipo, pe.estado, to_char(${ref}, 'YYYY-MM-DD') AS ref,
      trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS paciente, pi.estado_informe AS informe ${J} WHERE ${w} ORDER BY ${ref} ASC, pe.id ASC LIMIT 12`);
  return { total: Number(t?.n) || 0, imagenes: Number(t?.img) || 0, desde: t?.desde ?? null, hasta: t?.hasta ?? null,
    corte: new Date(new Date().setMonth(new Date().getMonth() - r.meses)).toISOString().slice(0, 10), anios: anios.map((x) => ({ anio: Number(x.a), n: Number(x.n) })), filas };
}

/** Un lote a la papelera (los más viejos primero). */
async function correr(r: Purga, uid: number, origen: string, p?: Peticion) {
  const { w, ref } = donde(r);
  const movidos = (await sel<F>(`WITH c AS (SELECT pe.id ${J} WHERE ${w} ORDER BY ${ref} ASC, pe.id ASC LIMIT ${r.lote})
    UPDATE pacs.estudios e SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m FROM c WHERE e.id = c.id AND e.deleted_at IS NULL RETURNING e.numero_estudio AS n`,
    { u: uid || null, m: `Retención (${origen})` })).map((x) => s(x.n));
  for (const n of movidos) await registrarLog(uid, 'pacs_purga', 'pacs', `Retención (${origen}): estudio ${n} enviado a la papelera`, p ?? { ip: 'sistema', ua: 'retencion' });
  const quedan = await num(`SELECT count(*) ${J} WHERE ${w}`);
  const res = { fecha: new Date().toISOString(), origen, movidos: movidos.length, numeros: movidos.slice(0, 30), quedan };
  await ponerCfg({ pacs_purga_ultimo_resultado: JSON.stringify(res) });
  return res;
}

export async function ejecutar(q: Quien, p: Peticion) {
  exigir(puede(q, P) && puede(q, 'puede_eliminar_pacs'), 'Necesitas permiso de configuración de PACS y de eliminar estudios.');
  const r = normalizar(await leerAjustes());
  const res = await correr(r, q.uid, 'manual', p);
  await log(q, 'pacs_purga_manual', `Retención manual: ${res.movidos} estudio(s) a la papelera, quedan ${res.quedan}`, p);
  return res;
}

/** Automática: la lanza la lista de PACS; corre una sola vez al día y solo si está activa (quien gana la fecha, corre). */
export async function auto(q: Quien) {
  exigir(puede(q, 'puede_ver_pacs'));
  const r = normalizar(await leerAjustes());
  if (!r.activa) return { corrio: false };
  const hoy = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria) VALUES ('pacs_purga_ultima_fecha', '', 'string', 'pacs') ON CONFLICT (clave) DO NOTHING`);
  const toca = await num(`WITH u AS (UPDATE sistema.configuracion SET valor = :h WHERE clave = 'pacs_purga_ultima_fecha' AND coalesce(valor, '') <> :h RETURNING 1) SELECT count(*) FROM u`, { h: hoy });
  if (!toca) return { corrio: false };
  try { return { corrio: true, resultado: await correr(r, r.responsable || q.uid, 'automática') }; } catch (e) { console.error('[pacs-purga]', (e as Error).message); return { corrio: false }; }
}

export async function ajustes(q: Quien) {
  exigir(puede(q, P), 'No tienes permiso para la retención de PACS.');
  const u = await cfgTexto('pacs_purga_ultimo_resultado', '');
  let ultimo: unknown = null; try { ultimo = u ? JSON.parse(u) : null; } catch { ultimo = null; }
  return { valores: await leerAjustes(), ultimo, admin: await cfgTexto('smtp_admin_email', '') };
}
export async function guardarAjustes(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para la retención de PACS.');
  const v = (i.valores ?? {}) as Record<string, unknown>, r = normalizar(v);
  const dias = Math.max(1, Math.min(60, Math.trunc(Number(v.pacs_recordatorio_dias)) || 3));
  const val = { pacs_purga_activa: r.activa ? '1' : '0', pacs_purga_meses: String(r.meses), pacs_purga_base: r.base, pacs_purga_cancelados: r.cancelados ? '1' : '0',
    pacs_purga_sin_informe: r.sin_inf ? '1' : '0', pacs_purga_proteger_ultimo: r.proteger ? '1' : '0', pacs_purga_lote: String(r.lote),
    pacs_purga_responsable: String(r.activa ? q.uid : r.responsable), pacs_recordatorio_dias: String(dias), pacs_recordatorio_activo: v.pacs_recordatorio_activo === true || v.pacs_recordatorio_activo === '1' ? '1' : '0',
    pacs_ia_activa: v.pacs_ia_activa === false || v.pacs_ia_activa === '0' ? '0' : '1', pacs_ia_limite_diario: String(Math.max(1, Math.min(1000, Math.trunc(Number(v.pacs_ia_limite_diario)) || 20))) };
  if (r.activa && !puede(q, 'puede_eliminar_pacs')) throw err('Para activar la retención automática necesitas también el permiso de eliminar estudios.');
  await ponerCfg(val);
  await log(q, 'pacs_ajustes', `Retención PACS: ${r.activa ? `activa, ${r.meses} meses por ${r.base}` : 'apagada'} · recordatorio ${val.pacs_recordatorio_activo === '1' ? `a los ${dias} días` : 'apagado'} · IA ${val.pacs_ia_activa === '1' ? `encendida (${val.pacs_ia_limite_diario}/día)` : 'apagada'}`, p);
  return { ok: true, msg: 'Ajustes de PACS guardados.' };
}
