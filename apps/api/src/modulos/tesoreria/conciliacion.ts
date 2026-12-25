import type { Conciliacion, DetalleConciliacion, LineaExtracto, MovLibro, ResumenConciliacion } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, r2, s, type Quien } from './comun';
import { leerExtracto } from './extracto';

/**
 * Conciliación bancaria (fin-7d1): extracto importado → cada línea se empareja con un movimiento del libro (solo por monto
 * igual y fecha a ±5 días, prefiriendo la misma referencia) y se calcula: saldo del banco ± lo que está en tránsito contra
 * el saldo del libro ± lo que el banco registró y el libro no. Cerrar (con diferencia cero) deja los movimientos
 * conciliados. Ver pide «Ver contabilidad»; todo lo demás «Editar movimientos». Acciones de línea: conciliacionLineas.ts.
 */
export const SIGNO = `CASE WHEN m.tipo IN ('retiro', 'cargo') THEN -m.monto ELSE m.monto END`;
const FILA_C = `c.id::int AS id, c.banco_id::int AS banco_id, coalesce((SELECT nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) FROM contabilidad.bancos WHERE id = c.banco_id), '') AS banco,
  c.desde::text AS desde, c.hasta::text AS hasta, c.saldo_extracto::float AS saldo_extracto, c.estado, coalesce(c.archivo, '') AS archivo, coalesce(c.notas, '') AS notas,
  to_char(c.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY') AS creado, to_char(c.cerrada_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY') AS cerrada,
  (SELECT count(*)::int FROM contabilidad.extracto_lineas l WHERE l.conciliacion_id = c.id) AS lineas_n,
  (SELECT count(*)::int FROM contabilidad.extracto_lineas l WHERE l.conciliacion_id = c.id AND l.estado = 'pendiente') AS pendientes, c.diferencia::float AS diferencia`;

export async function leerConc(c: Cliente | undefined, id: number, bloquear = false) {
  const r = await uno<Conciliacion>(`SELECT ${FILA_C} FROM contabilidad.conciliaciones c WHERE c.id = :id AND c.deleted_at IS NULL${bloquear ? ' FOR UPDATE' : ''}`, { id }, c);
  if (!r) throw err('Esa conciliación no existe.', 404, 'no_encontrado');
  return r;
}

export async function listarConciliaciones(q: Quien, bancoId: number) {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  return { items: await sel<Conciliacion>(`SELECT ${FILA_C} FROM contabilidad.conciliaciones c WHERE c.banco_id = :bancoId AND c.deleted_at IS NULL ORDER BY c.hasta DESC, c.id DESC LIMIT 60`, { bancoId }) };
}

export function previaExtracto(q: Quien, i: Record<string, unknown>) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso.');
  const { todas: _t, ...r } = leerExtracto(s(i.texto).slice(0, 2_000_000), (i.mapa ?? undefined) as Record<string, number> | undefined);
  return r;
}

/** Empareja solas las líneas pendientes con movimientos libres del mismo banco (monto igual, fecha ±5 días). */
export async function autoEmparejar(c: Cliente, cid: number): Promise<number> {
  const conc = await uno<{ banco_id: number; hasta: string }>(`SELECT banco_id::int AS banco_id, hasta::text AS hasta FROM contabilidad.conciliaciones WHERE id = :cid`, { cid }, c);
  const lineas = await sel<{ id: number; fecha: string; monto: number; referencia: string }>(`SELECT id::int AS id, fecha::text AS fecha, monto::float AS monto, coalesce(referencia, '') AS referencia
    FROM contabilidad.extracto_lineas WHERE conciliacion_id = :cid AND estado = 'pendiente' ORDER BY orden`, { cid }, c);
  const movs = await sel<{ id: number; fecha: string; monto: number; referencia: string }>(`SELECT m.id::int AS id, m.fecha::text AS fecha, (${SIGNO})::float AS monto, coalesce(m.referencia, '') AS referencia
    FROM contabilidad.banco_movimientos m WHERE m.banco_id = :b AND m.deleted_at IS NULL AND NOT coalesce(m.conciliado, false) AND m.fecha <= :h::date + 5
      AND m.id NOT IN (SELECT movimiento_id FROM contabilidad.extracto_lineas WHERE conciliacion_id = :cid AND movimiento_id IS NOT NULL)`, { b: conc!.banco_id, h: conc!.hasta, cid }, c);
  const usados = new Set<number>(), dia = (f: string) => Date.parse(`${f}T12:00:00Z`) / 86400_000;
  let n = 0;
  for (const l of lineas) {
    const cands = movs.filter((m) => !usados.has(m.id) && Math.abs(m.monto - l.monto) < 0.005 && Math.abs(dia(m.fecha) - dia(l.fecha)) <= 5);
    if (!cands.length) continue;
    const ref = l.referencia.replace(/\W/g, '');
    cands.sort((a, b) => Number(!!ref && b.referencia.replace(/\W/g, '').includes(ref)) - Number(!!ref && a.referencia.replace(/\W/g, '').includes(ref)) || Math.abs(dia(a.fecha) - dia(l.fecha)) - Math.abs(dia(b.fecha) - dia(l.fecha)));
    usados.add(cands[0]!.id); n++;
    await ej(`UPDATE contabilidad.extracto_lineas SET movimiento_id = :m, estado = 'emparejada', auto = true WHERE id = :id`, { m: cands[0]!.id, id: l.id }, c);
  }
  return n;
}

export async function crearConciliacion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para conciliar.');
  const bancoId = Number(i.banco_id) || 0, hasta = /^\d{4}-\d{2}-\d{2}$/.test(s(i.hasta)) ? s(i.hasta) : '', saldo = r2(Number(i.saldo_extracto) || 0);
  if (!hasta) throw err('Escribe la fecha de corte del extracto.');
  const ex = leerExtracto(s(i.texto).slice(0, 2_000_000), (i.mapa ?? undefined) as Record<string, number> | undefined);
  if (ex.errores.length && !ex.todas.length) throw err(ex.errores[0]!);
  const filas = ex.todas.filter((f) => f.fecha <= hasta);
  const r = await tx(async (c) => {
    const b = await uno<{ nombre: string }>(`SELECT nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS nombre FROM contabilidad.bancos WHERE id = :bancoId AND deleted_at IS NULL FOR UPDATE`, { bancoId }, c);
    if (!b) throw err('Esa cuenta de banco no existe.');
    if (await uno(`SELECT 1 AS x FROM contabilidad.conciliaciones WHERE banco_id = :bancoId AND estado = 'abierta' AND deleted_at IS NULL`, { bancoId }, c)) throw err('Ya hay una conciliación abierta de este banco: termínala o elimínala primero.');
    const desde = filas.length ? filas.reduce((a, f) => (f.fecha < a ? f.fecha : a), filas[0]!.fecha) : null;
    const cid = (await uno<{ id: number }>(`INSERT INTO contabilidad.conciliaciones (banco_id, desde, hasta, saldo_extracto, archivo, notas, creado_por) VALUES (:bancoId, :desde, :hasta, :saldo, :arch, :notas, :u)
      RETURNING id::int AS id`, { bancoId, desde, hasta, saldo, arch: s(i.archivo).slice(0, 200) || null, notas: s(i.notas).slice(0, 500) || null, u: q.uid }, c))!.id;
    // Todas las líneas en una sola consulta (arq-3, N3)
    if (filas.length) await ej(`INSERT INTO contabilidad.extracto_lineas (conciliacion_id, orden, fecha, descripcion, referencia, monto)
      SELECT :cid, x.o - 1, x.f, x.d, x.r, x.m FROM unnest(:fs::date[], :ds::text[], :rs::text[], :ms::numeric[]) WITH ORDINALITY AS x(f, d, r, m, o)`,
      { cid, fs: filas.map((f) => f.fecha), ds: filas.map((f) => f.descripcion), rs: filas.map((f) => f.referencia), ms: filas.map((f) => f.monto) }, c);
    return { cid, banco: b.nombre, auto: await autoEmparejar(c, cid) };
  });
  await registrarLog(q.uid, 'conciliacion_crear', 'tesoreria', `Importó el extracto de «${r.banco}» al ${hasta}: ${filas.length} líneas, ${r.auto} emparejadas solas`, p, { referencia: r.cid });
  return { id: r.cid, mensaje: `Extracto importado: ${filas.length} líneas, ${r.auto} emparejadas solas.${ex.todas.length > filas.length ? ` ${ex.todas.length - filas.length} posteriores al corte no se tomaron.` : ''}` };
}

export async function resumenConc(c: Cliente | undefined, cid: number): Promise<{ libro: MovLibro[]; resumen: ResumenConciliacion }> {
  const k = await leerConc(c, cid);
  const libro = await sel<MovLibro>(`SELECT m.id::int AS id, m.fecha::text AS fecha, m.tipo, (${SIGNO})::float AS monto, coalesce(m.descripcion, '') AS descripcion, coalesce(m.referencia, '') AS referencia,
      EXISTS (SELECT 1 FROM contabilidad.extracto_lineas l WHERE l.conciliacion_id = :cid AND l.movimiento_id = m.id) AS emparejado
    FROM contabilidad.banco_movimientos m WHERE m.banco_id = :b AND m.deleted_at IS NULL AND m.fecha <= :h::date
      AND (NOT coalesce(m.conciliado, false) OR m.conciliacion_id = :cid) ORDER BY m.fecha, m.id LIMIT 3000`, { cid, b: k.banco_id, h: k.hasta }, c);
  const libros = await uno<{ s: number }>(`SELECT (coalesce(b.saldo_actual, 0) - coalesce((SELECT sum(${SIGNO}) FROM contabilidad.banco_movimientos m WHERE m.banco_id = b.id AND m.deleted_at IS NULL AND m.fecha > :h::date), 0))::float AS s
    FROM contabilidad.bancos b WHERE b.id = :b`, { b: k.banco_id, h: k.hasta }, c);
  const sinLibro = await uno<{ s: number }>(`SELECT coalesce(sum(monto), 0)::float AS s FROM contabilidad.extracto_lineas WHERE conciliacion_id = :cid AND estado = 'pendiente'`, { cid }, c);
  const ent = r2(libro.filter((m) => !m.emparejado && m.monto > 0).reduce((a, m) => a + m.monto, 0)), sal = r2(-libro.filter((m) => !m.emparejado && m.monto < 0).reduce((a, m) => a + m.monto, 0));
  const saldoLib = r2(libros?.s ?? 0), bancoAj = r2(k.saldo_extracto + ent - sal), libAj = r2(saldoLib + (sinLibro?.s ?? 0));
  return { libro, resumen: { saldo_extracto: k.saldo_extracto, saldo_libros: saldoLib, transito_entradas: ent, transito_salidas: sal, banco_sin_libro: r2(sinLibro?.s ?? 0),
    banco_ajustado: bancoAj, libros_ajustado: libAj, diferencia: r2(bancoAj - libAj) } };
}

export async function verConciliacion(q: Quien, cid: number): Promise<DetalleConciliacion> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const conciliacion = await leerConc(undefined, cid);
  const lineas = await sel<LineaExtracto>(`SELECT l.id::int AS id, l.fecha::text AS fecha, coalesce(l.descripcion, '') AS descripcion, coalesce(l.referencia, '') AS referencia, l.monto::float AS monto,
      l.estado, l.auto, l.movimiento_id::int AS movimiento_id, coalesce((SELECT to_char(m.fecha, 'DD/MM') || ' · ' || coalesce(nullif(m.descripcion, ''), m.tipo) FROM contabilidad.banco_movimientos m WHERE m.id = l.movimiento_id), '') AS mov
    FROM contabilidad.extracto_lineas l WHERE l.conciliacion_id = :cid ORDER BY l.orden`, { cid });
  return { conciliacion, lineas, ...(await resumenConc(undefined, cid)) };
}

export async function cerrarConciliacion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para conciliar.');
  const cid = Number(i.id) || 0, a = s(i.accion);
  const r = await tx(async (c) => {
    const k = await leerConc(c, cid, true);
    if (a === 'cerrar') {
      if (k.estado !== 'abierta') throw err('Ya estaba cerrada.');
      const { resumen } = await resumenConc(c, cid);
      if (k.pendientes) throw err(`Quedan ${k.pendientes} línea(s) del extracto sin resolver: emparéjalas, regístralas o ignóralas.`);
      if (Math.abs(resumen.diferencia) >= 0.005) throw err(`Hay una diferencia de ${dinero(resumen.diferencia)}: revisa los montos antes de cerrar.`);
      await ej(`UPDATE contabilidad.banco_movimientos SET conciliado = true, conciliacion_id = :cid WHERE id IN (SELECT movimiento_id FROM contabilidad.extracto_lineas WHERE conciliacion_id = :cid AND movimiento_id IS NOT NULL)`, { cid }, c);
      await ej(`UPDATE contabilidad.conciliaciones SET estado = 'cerrada', cerrada_por = :u, cerrada_en = now(), saldo_libros = :sl, diferencia = 0 WHERE id = :cid`, { cid, u: q.uid, sl: resumen.saldo_libros }, c);
    } else if (a === 'reabrir') {
      if (k.estado !== 'cerrada') throw err('No está cerrada.');
      if (await uno(`SELECT 1 AS x FROM contabilidad.conciliaciones WHERE banco_id = :b AND deleted_at IS NULL AND (hasta > :h::date OR estado = 'abierta') AND id <> :cid`, { b: k.banco_id, h: k.hasta, cid }, c)) throw err('Solo se puede reabrir la última conciliación del banco.');
      await ej(`UPDATE contabilidad.banco_movimientos SET conciliado = false, conciliacion_id = NULL WHERE conciliacion_id = :cid`, { cid }, c);
      await ej(`UPDATE contabilidad.conciliaciones SET estado = 'abierta', cerrada_por = NULL, cerrada_en = NULL WHERE id = :cid`, { cid }, c);
    } else if (a === 'eliminar') {
      if (k.estado !== 'abierta') throw err('Una conciliación cerrada no se elimina: reábrela primero.');
      await ej(`UPDATE contabilidad.conciliaciones SET deleted_at = now() WHERE id = :cid`, { cid }, c);
    } else throw err('Acción no reconocida.');
    return k;
  });
  const msg = a === 'cerrar' ? 'Conciliación cerrada: los movimientos quedaron conciliados.' : a === 'reabrir' ? 'Conciliación reabierta.' : 'Conciliación eliminada.';
  await registrarLog(q.uid, `conciliacion_${a}`, 'tesoreria', `${msg} «${r.banco}» al ${r.hasta}`, p, { referencia: cid });
  return { mensaje: msg };
}
