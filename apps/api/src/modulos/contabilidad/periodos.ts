import type { FiscalCtb, HistPeriodo, PaginaPeriodos, PeriodoCtb, TipoPeriodoCtb } from '@ecovita/shared';
import { ej, num, sel, uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { periodoDe } from '../agenda/contab';
import { err, exigir, s, type Quien } from '../tesoreria/comun';

/**
 * Períodos (fin-8b1 = cpListar, cpFiscalGuardar/Eliminar, cpContableGuardar/Eliminar de contab-periodos.php): años
 * fiscales y sus meses/trimestres con el uso (asientos, borradores, monto) y el historial de cada cambio.
 * Lo borrado va con deleted_at (y estatus 'eliminado', que es lo que leen los asientos automáticos).
 */
export const VIVO_P = `deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado'`;
export const TF = 'contabilidad.periodos_fiscales', TC = 'contabilidad.periodos_contables';
const fechaOk = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) && !Number.isNaN(Date.parse(s(v))) ? s(v) : null);
const fmt = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const POR = `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = x.closed_by), '')`;

export async function historial(tipo: 'fiscal' | 'contable', id: number, accion: string, motivo: string, uid: number, detalle?: unknown, c?: Cliente) {
  await ej(`INSERT INTO contabilidad.periodos_historial (tipo, periodo_id, accion, motivo, detalle, usuario_id, creado_en) VALUES (:t, :id, :a, :m, :d, :u, now())`,
    { t: tipo, id, a: accion, m: motivo.slice(0, 500), d: detalle === undefined ? null : JSON.stringify(detalle), u: uid }, c);
}
export async function leer(t: string, id: number, c?: Cliente, bloquear = false) {
  return uno<Record<string, unknown> & { id: number; nombre: string; estado: string; fecha_inicio: string; fecha_fin: string }>(
    `SELECT *, id::int AS id, fecha_inicio::text AS fecha_inicio, fecha_fin::text AS fecha_fin, coalesce(estado, 'abierto') AS estado FROM ${t} WHERE id = :id AND ${VIVO_P}${bloquear ? ' FOR UPDATE' : ''}`, { id }, c);
}
export async function uso(desde: string, hasta: string, periodo?: number, c?: Cliente) {
  return (await uno<{ asientos: number; gastos: number }>(`SELECT
      (SELECT count(*)::int FROM contabilidad.asientos WHERE deleted_at IS NULL AND (fecha BETWEEN :d AND :h${periodo ? ' OR periodo_contable_id = :p' : ''})) AS asientos,
      (SELECT count(*)::int FROM contabilidad.gastos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND fecha BETWEEN :d AND :h) AS gastos`,
    { d: desde, h: hasta, p: periodo ?? 0 }, c))!;
}

export async function listarPeriodos(q: Quien): Promise<PaginaPeriodos> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const hoy = (await uno<{ h: string }>(`SELECT (now() AT TIME ZONE 'America/Santo_Domingo')::date::text AS h`))!.h;
  const cs = await sel<PeriodoCtb>(`SELECT x.id::int AS id, x.periodo_fiscal_id::int AS periodo_fiscal_id, x.nombre, coalesce(x.tipo, 'manual') AS tipo, x.numero,
      x.fecha_inicio::text AS fecha_inicio, x.fecha_fin::text AS fecha_fin, coalesce(x.estado, 'abierto') AS estado, x.closed_at::text AS cerrado_en, ${POR} AS cerrado_por,
      coalesce(x.motivo_cierre, '') AS motivo_cierre, coalesce(a.conf, 0)::int AS asientos, coalesce(a.borr, 0)::int AS borradores, coalesce(a.monto, 0)::float AS monto,
      (:hoy::date BETWEEN x.fecha_inicio AND x.fecha_fin) AS es_hoy
    FROM ${TC} x LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE estado = 'confirmado') AS conf, count(*) FILTER (WHERE estado = 'borrador') AS borr,
      sum(total_debe) FILTER (WHERE estado = 'confirmado') AS monto FROM contabilidad.asientos WHERE deleted_at IS NULL AND fecha BETWEEN x.fecha_inicio AND x.fecha_fin) a ON true
    WHERE ${VIVO_P.replace(/(deleted_at|estatus)/g, 'x.$1')} ORDER BY x.fecha_inicio, x.id`, { hoy });
  const fs = await sel<Omit<FiscalCtb, 'contables' | 'n' | 'n_cerrados' | 'avance'> & { cierre_id: number | null }>(`SELECT x.id::int AS id, x.nombre,
      coalesce(x.ejercicio, extract(year FROM x.fecha_fin)::int) AS ejercicio, x.fecha_inicio::text AS fecha_inicio, x.fecha_fin::text AS fecha_fin,
      coalesce(x.estado, 'abierto') AS estado, x.closed_at::text AS cerrado_en, ${POR} AS cerrado_por, coalesce(x.motivo_cierre, '') AS motivo_cierre,
      x.cierre_asiento_id::int AS cierre_id, (:hoy::date BETWEEN x.fecha_inicio AND x.fecha_fin) AS es_hoy, NULL AS cierre
    FROM ${TF} x WHERE ${VIVO_P.replace(/(deleted_at|estatus)/g, 'x.$1')} ORDER BY x.fecha_inicio DESC, x.id DESC`, { hoy });
  const ids = new Set(fs.map((f) => f.id)), ahora = Date.now();
  const fiscales: FiscalCtb[] = [];
  for (const f of fs) {
    const contables = cs.filter((c) => c.periodo_fiscal_id === f.id), ini = Date.parse(f.fecha_inicio), fin = Date.parse(`${f.fecha_fin}T23:59:59`);
    const cierre = f.cierre_id ? await uno<{ id: number; numero: string; estado: string }>(`SELECT id::int AS id, numero, estado FROM contabilidad.asientos WHERE id = :id`, { id: f.cierre_id }) : null;
    const { cierre_id: _x, ...resto } = f;
    fiscales.push({ ...resto, cierre: cierre ?? null, contables, n: contables.length, n_cerrados: contables.filter((c) => c.estado !== 'abierto').length,
      avance: fin > ini ? Math.max(0, Math.min(100, Math.round(((ahora - ini) / (fin - ini)) * 100))) : 0 });
  }
  const p = await periodoDe(hoy);
  return { fiscales, sueltos: cs.filter((c) => !c.periodo_fiscal_id || !ids.has(c.periodo_fiscal_id)), hoy: { nombre: p.nombre, estado: p.estado }, fecha_hoy: hoy,
    exigir: (await cfgTexto('contab_exigir_periodo', '0')) === '1' };
}

export async function guardarFiscal(q: Quien, i: Record<string, unknown>, c?: Cliente): Promise<number> {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para editar períodos.');
  const id = Number(i.id) || 0, ini = fechaOk(i.fecha_inicio), fin = fechaOk(i.fecha_fin);
  if (!ini || !fin) throw err('Las fechas del año fiscal no son válidas.');
  if (fin < ini) throw err('La fecha final no puede ser anterior a la inicial.');
  if ((Date.parse(fin) - Date.parse(ini)) / 86_400_000 + 1 > 550) throw err('Un año fiscal no puede durar más de 18 meses.');
  const ejer = Number(i.ejercicio) || Number(fin.slice(0, 4)), nombre = s(i.nombre).trim().slice(0, 100) || `Año fiscal ${ejer}`;
  const choca = await uno<{ nombre: string }>(`SELECT nombre FROM ${TF} WHERE ${VIVO_P} AND id <> :id AND fecha_inicio <= :f AND fecha_fin >= :i LIMIT 1`, { id, i: ini, f: fin }, c);
  if (choca) throw err(`Esas fechas se cruzan con el año fiscal «${choca.nombre}».`);
  if (id) {
    const f = await leer(TF, id, c, true);
    if (!f) throw err('Año fiscal no encontrado.', 404);
    if (f.estado !== 'abierto') throw err('El año fiscal está cerrado: reábrelo para editarlo.');
    if (await num(`SELECT count(*) FROM ${TC} WHERE ${VIVO_P} AND periodo_fiscal_id = :id AND (fecha_inicio < :i OR fecha_fin > :f)`, { id, i: ini, f: fin }, c))
      throw err('Hay meses de este año que quedarían fuera de las fechas nuevas. Ajusta o borra esos meses primero.');
    await ej(`UPDATE ${TF} SET nombre = :n, ejercicio = :e, fecha_inicio = :i, fecha_fin = :f, actualizado_en = now() WHERE id = :id`, { n: nombre, e: ejer, i: ini, f: fin, id }, c);
    await historial('fiscal', id, 'editar', '', q.uid, { antes: [f.nombre, f.fecha_inicio, f.fecha_fin], despues: [nombre, ini, fin] }, c);
    return id;
  }
  const nuevo = (await uno<{ id: number }>(`INSERT INTO ${TF} (nombre, ejercicio, fecha_inicio, fecha_fin, estado, estatus, numero_secuencial, creado_por, creado_en)
      VALUES (:n, :e, :i, :f, 'abierto', 'activo', (SELECT coalesce(max(numero_secuencial), 0) + 1 FROM ${TF}), :u, now()) RETURNING id::int AS id`, { n: nombre, e: ejer, i: ini, f: fin, u: q.uid }, c))!.id;
  await historial('fiscal', nuevo, 'crear', '', q.uid, [nombre, ini, fin], c);
  return nuevo;
}

export async function guardarContable(q: Quien, i: Record<string, unknown>, c?: Cliente): Promise<number> {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para editar períodos.');
  const id = Number(i.id) || 0, fid = Number(i.periodo_fiscal_id) || 0, ini = fechaOk(i.fecha_inicio), fin = fechaOk(i.fecha_fin), nombre = s(i.nombre).trim().slice(0, 100);
  const tipo: TipoPeriodoCtb = (['mensual', 'trimestral', 'anual', 'manual'] as const).find((t) => t === i.tipo) ?? 'manual';
  const numero = i.numero === '' || i.numero == null ? null : Math.max(1, Number(i.numero) || 1);
  if (!fid) throw err('Elige el año fiscal del período.');
  if (!nombre) throw err('Escribe el nombre del período (ej. «Enero 2026»).');
  if (!ini || !fin) throw err('Las fechas del período no son válidas.');
  if (fin < ini) throw err('La fecha final no puede ser anterior a la inicial.');
  const f = await leer(TF, fid, c);
  if (!f) throw err('El año fiscal elegido no existe.');
  if (f.estado !== 'abierto') throw err(`El año fiscal «${f.nombre}» está cerrado.`);
  if (ini < f.fecha_inicio || fin > f.fecha_fin) throw err(`El período tiene que quedar dentro del año fiscal (${fmt(f.fecha_inicio)} al ${fmt(f.fecha_fin)}).`);
  const choca = await uno<{ nombre: string }>(`SELECT nombre FROM ${TC} WHERE ${VIVO_P} AND id <> :id AND fecha_inicio <= :f AND fecha_fin >= :i LIMIT 1`, { id, i: ini, f: fin }, c);
  if (choca) throw err(`Esas fechas se cruzan con el período «${choca.nombre}».`);
  if (numero !== null) {
    const rep = await uno<{ nombre: string }>(`SELECT nombre FROM ${TC} WHERE ${VIVO_P} AND id <> :id AND periodo_fiscal_id = :fid AND numero = :n LIMIT 1`, { id, fid, n: numero }, c);
    if (rep) throw err(`El número ${numero} ya lo tiene «${rep.nombre}» en este año.`);
  }
  if (id) {
    const x = await leer(TC, id, c, true);
    if (!x) throw err('Período no encontrado.', 404);
    if (x.estado !== 'abierto') throw err('El período está cerrado: reábrelo para editarlo.');
    if ((x.fecha_inicio !== ini || x.fecha_fin !== fin) && (await uso(x.fecha_inicio, x.fecha_fin, id, c)).asientos)
      throw err('No se pueden cambiar las fechas: el período ya tiene asientos. Solo puedes cambiarle el nombre.');
    await ej(`UPDATE ${TC} SET periodo_fiscal_id = :fid, nombre = :n, tipo = :t, numero = :num, fecha_inicio = :i, fecha_fin = :f, actualizado_en = now() WHERE id = :id`,
      { fid, n: nombre, t: tipo, num: numero, i: ini, f: fin, id }, c);
    await historial('contable', id, 'editar', '', q.uid, { antes: [x.nombre, x.fecha_inicio, x.fecha_fin], despues: [nombre, ini, fin] }, c);
    return id;
  }
  const nuevo = (await uno<{ id: number }>(`INSERT INTO ${TC} (periodo_fiscal_id, nombre, tipo, numero, fecha_inicio, fecha_fin, estado, estatus, numero_secuencial, creado_por, creado_en)
      VALUES (:fid, :n, :t, :num, :i, :f, 'abierto', 'activo', (SELECT coalesce(max(numero_secuencial), 0) + 1 FROM ${TC}), :u, now()) RETURNING id::int AS id`,
    { fid, n: nombre, t: tipo, num: numero, i: ini, f: fin, u: q.uid }, c))!.id;
  await historial('contable', nuevo, 'crear', '', q.uid, [nombre, ini, fin], c);
  return nuevo;
}

/** Borrar (solo abierto y sin movimientos). Un año no se borra mientras tenga meses. */
export async function eliminarPeriodo(q: Quien, tipo: 'fiscal' | 'contable', id: number, c?: Cliente) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para editar períodos.');
  const x = await leer(tipo === 'fiscal' ? TF : TC, id, c, true);
  if (!x) throw err('Período no encontrado.', 404);
  if (x.estado !== 'abierto') throw err('Un período cerrado no se borra.');
  if (tipo === 'fiscal' && (await num(`SELECT count(*) FROM ${TC} WHERE ${VIVO_P} AND periodo_fiscal_id = :id`, { id }, c)))
    throw err('Este año tiene meses. Bórralos primero (solo se puede si no tienen movimientos).');
  const u = await uso(x.fecha_inicio, x.fecha_fin, tipo === 'contable' ? id : undefined, c);
  if (u.asientos || u.gastos) throw err(`No se puede borrar «${x.nombre}»: tiene ${u.asientos} asiento(s) y ${u.gastos} gasto(s). Déjalo abierto o ciérralo.`);
  await ej(`UPDATE ${tipo === 'fiscal' ? TF : TC} SET estatus = 'eliminado', deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }, c);
  await historial(tipo, id, 'eliminar', '', q.uid, undefined, c);
}

export async function leerHistorial(q: Quien, tipo: string, id: number): Promise<HistPeriodo[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  return sel<HistPeriodo>(`SELECT h.accion, coalesce(h.motivo, '') AS motivo, coalesce(h.detalle, '') AS detalle, to_char(h.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = h.usuario_id), '') AS usuario
    FROM contabilidad.periodos_historial h WHERE h.tipo = :t AND h.periodo_id = :id AND h.deleted_at IS NULL ORDER BY h.id DESC LIMIT 100`, { t: tipo === 'fiscal' ? 'fiscal' : 'contable', id });
}
