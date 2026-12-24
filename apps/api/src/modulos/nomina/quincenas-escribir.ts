import type { PoolClient } from 'pg';
import {
  AVISOS_CON_NOTA, AVISOS_DUROS, aprobarQuincenaSchema, calcularQuincenaSchema, finQuincena, nombreQuincena, quincenaDe,
  nombrePeriodo, reabrirQuincenaSchema, titulo, sumarQuincenas, type AvisoRecibo, type TipoPeriodo,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, exigirEditar, hoyRD, validar, type Quien } from './comun';
import { alFinal, regresarCorridas } from './prestamos-escribir';
import { frenoCierre } from './quincenas-cierre';
import { armarQuincena, type QuincenaArmada } from './quincenas-datos';
import { asentarQuincena, desasentarQuincena } from './quincenas-asiento';
import { armarEspecial, type PeriodoEspecial } from './especiales-datos';
import { armarLiquidacion, bajaPorLiquidacion } from './liquidacion-datos';
import { frenoAsistencia } from '../ponche/cierre-datos';

/**
 * Calcular, aprobar y reabrir una quincena (nom-3, D1–D8 aprobadas por Carlos el 13-dic-2026).
 * - Calcular o recalcular: quien prepara la nómina; rehace los recibos mientras no esté aprobada.
 * - Aprobar: otra persona con puede_aprobar_nomina, que no cobre en ella; el cálculo debe seguir igual (firma).
 *   Aplica las novedades, cobra las cuotas, pasa al final la que no cupo y deja para la siguiente el resto de un
 *   descuento parcial (D4).
 * - Reabrir: con nota y antes del pago (D5); deshace lo de aprobar. La cuota que se corrió se queda al final.
 */
const M = 'nomina';
const duro = new Set<string>(AVISOS_DUROS), conNota = new Set<string>(AVISOS_CON_NOTA);
export type Per = { id: number; quincena: string; estado: string; calculado_por: number | null; tipo: TipoPeriodo; anio: number | null;
  utilidad?: number | null; fuente?: PeriodoEspecial['fuente']; nota_utilidad?: string | null; etiqueta?: string | null };
/** nom-7: la quincena o la corrida especial, para los mensajes. */
export const nom = (p: Pick<Per, 'tipo' | 'quincena' | 'anio' | 'etiqueta'>) => nombrePeriodo(p.tipo, p.quincena, p.anio, p.etiqueta);
const COLS = `id::int, to_char(quincena, 'YYYY-MM-DD') AS quincena, estado, calculado_por::int, tipo, anio, utilidad::float,
  utilidad_fuente AS fuente, nota_utilidad, etiqueta`;
/** Arma la quincena, la corrida especial (nom-7) o la liquidación (nom-8) con los datos de hoy. */
export const armar = (per: Per, c: PoolClient) => (per.tipo === 'quincena' ? armarQuincena(per.quincena, c)
  : per.tipo === 'liquidacion' ? armarLiquidacion(per.id, c)
  : armarEspecial({ tipo: per.tipo as 'regalia' | 'bonificacion', anio: per.anio!, quincena: per.quincena, utilidad: per.utilidad ?? null, fuente: per.fuente ?? null, nota: per.nota_utilidad ?? null }, c));

/** Un solo paso a la vez sobre las quincenas (calcular, aprobar, reabrir y aprobar novedades): el orden no se rompe. */
export const candadoQuincenas = (c: PoolClient) => ej(`SELECT pg_advisory_xact_lock(hashtext('nomina.periodos'))`, {}, c);
const posteriorAprobada = (c: PoolClient, q: string) =>
  uno(`SELECT 1 FROM nomina.periodos WHERE tipo = 'quincena' AND quincena > :q::date AND estado <> 'calculada'`, { q }, c);

export const leerPeriodo = async (c: PoolClient, id: number) => {
  const p = await uno<Per>(`SELECT ${COLS} FROM nomina.periodos WHERE id = :id FOR UPDATE`, { id }, c);
  if (!p) throw new HttpError(404, 'Esa quincena ya no existe: actualiza la lista.', 'no_encontrado');
  return p;
};

/** Avisos de toda la quincena, sin repetir clave (los de cada recibo y los generales). */
export function avisosDe(a: QuincenaArmada): AvisoRecibo[] {
  const vistos = new Set<string>(), out: AvisoRecibo[] = [];
  for (const x of [...a.avisos, ...a.recibos.flatMap((r) => r.r.avisos)]) if (!vistos.has(x.clave)) { vistos.add(x.clave); out.push(x); }
  return out;
}

export async function guardar(c: PoolClient, periodoId: number, a: QuincenaArmada) {
  await ej(`DELETE FROM nomina.recibos WHERE periodo_id = :periodoId`, { periodoId }, c);
  for (const { empleadoId, salario, r } of a.recibos) {
    const rec = await uno<{ id: number }>(`INSERT INTO nomina.recibos (periodo_id, empleado_id, salario_mensual, dias, bruto, cotizable,
        gravable, descuentos, neto, afp, sfs, dependientes, isr, afp_empleador, sfs_empleador, srl, infotep, costo, avisos)
      VALUES (:periodoId, :empleadoId, :salario, :dias, :bruto, :cotizable, :gravable, :descuentos, :neto, :afp, :sfs, :dep, :isr,
        :afpP, :sfsP, :srl, :infotep, :costo, :avisos::jsonb) RETURNING id::int`, {
      periodoId, empleadoId, salario, dias: r.dias, bruto: r.bruto, cotizable: r.cotizable, gravable: r.gravable, descuentos: r.descuentos,
      neto: Math.max(0, r.neto), afp: r.retenido.afp, sfs: r.retenido.sfs, dep: r.retenido.dependientes, isr: r.retenido.isr,
      afpP: r.costo.afp, sfsP: r.costo.sfs, srl: r.costo.srl, infotep: r.costo.infotep, costo: r.costo.total, avisos: JSON.stringify(r.avisos),
    }, c);
    for (const [orden, l] of r.lineas.entries())
      await ej(`INSERT INTO nomina.recibo_lineas (recibo_id, orden, clave, nombre, tipo, monto, explica, origen_tipo, origen_id, origen_numero)
        VALUES (:rid, :orden, :clave, :nombre, :tipo, :monto, :explica, :ot, :oi, :on)`, {
        rid: rec!.id, orden, clave: l.clave, nombre: l.nombre, tipo: l.tipo, monto: l.monto, explica: l.explica,
        ot: l.origen?.tipo ?? null, oi: l.origen?.id ?? null, on: l.origen?.numero ?? null }, c);
  }
  const s = (f: (x: QuincenaArmada['recibos'][number]) => number) => a.recibos.reduce((t, x) => t + f(x), 0);
  await ej(`UPDATE nomina.periodos SET empleados = :n, bruto = :b, descuentos = :d, neto = :ne, costo = :co, firma = :firma,
      avisos = :av::jsonb WHERE id = :periodoId`, {
    periodoId, n: a.recibos.length, b: s((x) => x.r.bruto), d: s((x) => x.r.descuentos), ne: s((x) => Math.max(0, x.r.neto)),
    co: s((x) => x.r.costo.total), firma: a.firma, av: JSON.stringify(a.avisos) }, c);
}

export async function calcularQuincena(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const { quincena } = validar(calcularQuincenaSchema, i);
  if (quincena > sumarQuincenas(quincenaDe(hoyRD()), 1)) throw new HttpError(400, 'Esa quincena todavía no llega: calcula la actual o la siguiente.', 'quincena');
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    if (await posteriorAprobada(c, quincena)) throw new HttpError(409, 'Hay una quincena posterior aprobada: no se calcula una anterior.', 'quincena');
    // pon-4a (A9): sin la asistencia cerrada de quien tiene turno no se calcula
    const asis = await frenoAsistencia(quincena, c);
    if (asis) throw new HttpError(409, asis, 'asistencia');
    await ej(`INSERT INTO nomina.periodos (quincena) VALUES (:quincena::date) ON CONFLICT (quincena) WHERE tipo = 'quincena' DO NOTHING`, { quincena }, c);
    const per = await uno<Per>(`SELECT ${COLS} FROM nomina.periodos WHERE quincena = :quincena::date AND tipo = 'quincena' FOR UPDATE`, { quincena }, c);
    if (per!.estado !== 'calculada') throw new HttpError(409, 'Esta quincena ya está aprobada: para cambiarla, reábrela con una nota.', 'estado');
    const a = await armarQuincena(quincena, c);
    if (!a.recibos.length) throw new HttpError(409, 'No hay empleados con salario en esta quincena.', 'empleados');
    await guardar(c, per!.id, a);
    await ej(`UPDATE nomina.periodos SET calculado_por = :u, calculado_en = now() WHERE id = :id`, { u: q.uid, id: per!.id }, c);
    return { id: per!.id, n: a.recibos.length };
  });
  await registrarLog(q.uid, 'calcular_quincena', M, `Calculó la ${nombreQuincena(quincena)} (${r.n} empleados)`, p, { referencia: r.id });
  return { id: r.id, mensaje: `${nombreQuincena(quincena)} calculada: ${r.n} recibos.` };
}

/** Por qué esta persona no puede aprobar la quincena (null si puede). Lo usa también la pantalla. */
export async function motivoNoAprobar(q: Quien, per: Per, c?: PoolClient): Promise<string | null> {
  if (per.estado !== 'calculada') return 'Ya está aprobada.';
  if (per.calculado_por === q.uid) return 'La calculaste tú: la aprueba otra persona.';
  const suyo = await uno(`SELECT 1 FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id
    JOIN nomina.periodos p ON p.id = r.periodo_id WHERE p.id = :id AND e.usuario_id = :u`, { id: per.id, u: q.uid }, c);
  if (suyo) return `Cobras en la ${nom(per)}: la aprueba otra persona.`;
  if (per.tipo !== 'quincena') return null;
  const ant = await uno<{ estado: string; q: string }>(`SELECT estado, to_char(quincena, 'YYYY-MM-DD') AS q FROM nomina.periodos
    WHERE tipo = 'quincena' AND quincena < :q::date ORDER BY quincena DESC LIMIT 1`, { q: per.quincena }, c);
  if (ant && ant.estado === 'calculada') return `Aprueba primero la ${nombreQuincena(ant.q)}.`;
  return null;
}

export async function aprobarQuincena(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede aprobar una quincena.');
  const d = validar(aprobarQuincenaSchema, i);
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    const per = await leerPeriodo(c, d.id);
    if (per.tipo === 'quincena' && await posteriorAprobada(c, per.quincena)) throw new HttpError(409, 'Hay una quincena posterior aprobada: no se aprueba una anterior.', 'orden');
    const motivo = await motivoNoAprobar(q, per, c);
    if (motivo) throw new HttpError(per.estado !== 'calculada' ? 409 : 403, motivo, 'aprobar');
    const freno = await frenoCierre(c, per, false);
    if (freno) throw new HttpError(409, freno, 'declarado');
    const a = await armar(per, c);
    const actual = await uno<{ firma: string }>(`SELECT firma FROM nomina.periodos WHERE id = :id`, { id: per.id }, c);
    if (actual!.firma !== a.firma) throw new HttpError(409, 'Algo cambió desde el cálculo (novedades, salarios o préstamos): recalcula antes de aprobar.', 'recalcular');
    const avisos = avisosDe(a);
    const bloquea = avisos.find((x) => duro.has(x.clave));
    if (bloquea) throw new HttpError(409, bloquea.texto, bloquea.clave);
    if (avisos.some((x) => conNota.has(x.clave)) && d.nota.length < 10)
      throw new HttpError(400, 'Esta quincena necesita una nota: un salario bajo el mínimo o una 1.ª quincena simulada. Escribe por qué se aprueba así.', 'nota');
    const fin = finQuincena(per.quincena), sig = sumarQuincenas(per.quincena, 1);
    for (const x of a.recibos) {
      for (const k of x.r.cuotasCobradas) {
        const cuota = await uno<{ id: number }>(`UPDATE nomina.prestamo_cuotas SET cobrado = cobrado + :m,
            estado = CASE WHEN cobrado + :m >= monto THEN 'cobrada' ELSE estado END
          WHERE prestamo_id = :pr AND numero = :n AND estado = 'pendiente' AND cobrado + :m <= monto + 0.004 RETURNING id::int`, { m: k.monto, pr: k.prestamo_id, n: k.numero }, c);
        if (!cuota) throw new HttpError(409, 'Una cuota cambió desde el cálculo: recalcula antes de aprobar.', 'recalcular');
        await ej(`INSERT INTO nomina.prestamo_movimientos (prestamo_id, tipo, fecha, monto, nota, creado_por, periodo_id, cuota_id)
          VALUES (:pr, 'cuota', :fin::date, :m, :nota, :u, :per, :cuota)`, { pr: k.prestamo_id, fin, m: k.monto, nota: nombreQuincena(per.quincena), u: q.uid, per: per.id, cuota: cuota.id }, c);
        // FIN-7: el saldo nunca se recorta en silencio; si no alcanza, el préstamo cambió y hay que recalcular
        const pr = await uno<{ id: number }>(`UPDATE nomina.prestamos SET saldo = greatest(saldo - :m, 0),
            estado = CASE WHEN saldo - :m <= 0.004 THEN 'saldado' ELSE estado END
          WHERE id = :pr AND saldo >= :m - 0.004 RETURNING id::int`, { m: k.monto, pr: k.prestamo_id }, c);
        if (!pr) throw new HttpError(409, 'El saldo de un préstamo cambió desde el cálculo: recalcula antes de aprobar.', 'recalcular');
      }
      // De mayor a menor: correr la cuota n solo renumera las que van después de ella
      for (const k of [...x.r.cuotasCorridas].sort((a1, b1) => b1.numero - a1.numero)) await alFinal(c, k.prestamo_id, k.numero, per.id);
      const novs = x.r.lineas.filter((l) => l.origen?.tipo === 'novedad').map((l) => l.origen!.id);
      if (novs.length) await ej(`UPDATE nomina.novedades SET aplicada_periodo_id = :per WHERE id = ANY(:ids::bigint[]) AND repeticion = 'unica'`, { per: per.id, ids: novs }, c);
      for (const ap of x.r.aplicadas) {
        const resto = await uno<{ resto: string }>(`SELECT (monto - :m)::text AS resto FROM nomina.novedades WHERE id = :id`, { id: ap.id, m: ap.monto }, c);
        if (Number(resto?.resto ?? 0) > 0.004)
          await ej(`INSERT INTO nomina.novedades (empleado_id, concepto_id, repeticion, desde, monto, motivo, autorizacion, orden_menores,
              estado, revisado_por, revisado_en, origen_periodo_id)
            SELECT empleado_id, concepto_id, 'unica', :sig::date, :resto, :motivo, autorizacion, orden_menores, 'aprobada', :u, now(), :per
            FROM nomina.novedades WHERE id = :id`, { sig, resto: resto!.resto, motivo: `Resto de la ${nombreQuincena(per.quincena)} (no cupo en el neto).`, u: q.uid, per: per.id, id: ap.id }, c);
      }
    }
    // nom-4 (D1): el asiento de lo que se debe nace al aprobar
    const asiento = await asentarQuincena(c, per, a.recibos.map((x) => x.r), q.uid);
    await ej(`UPDATE nomina.periodos SET estado = 'aprobada', aprobado_por = :u, aprobado_en = now(), nota = nullif(:nota, ''), asiento_id = :as
      WHERE id = :id`, { u: q.uid, nota: d.nota, id: per.id, as: asiento }, c);
    if (per.tipo === 'liquidacion') await bajaPorLiquidacion(c, per.id, true); // nom-8 D1: de baja al aprobar
    return per;
  });
  await registrarLog(q.uid, 'aprobar_quincena', M, `Aprobó la ${nom(r)}${d.nota ? `. Nota: ${d.nota}` : ''}`, p, { referencia: r.id });
  return { mensaje: `${titulo(nom(r))} aprobada.` };
}

export async function reabrirQuincena(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede reabrir una quincena.');
  const d = validar(reabrirQuincenaSchema, i);
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    const per = await leerPeriodo(c, d.id);
    if (await uno(`SELECT 1 FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.periodo_id = :id AND e.usuario_id = :u`, { id: per.id, u: q.uid }, c))
      throw new HttpError(403, `Cobras en la ${nom(per)}: la reabre otra persona.`, 'reabrir');
    if (per.estado === 'pagada') throw new HttpError(409, 'Ya se pagó: la corrección va como novedad en la quincena siguiente.', 'estado');
    if (per.estado !== 'aprobada') throw new HttpError(409, 'La quincena no está aprobada.', 'estado');
    // D7: con un recibo pagado ya no se reabre; la corrección va como novedad en la siguiente
    if (await uno(`SELECT 1 FROM nomina.recibos WHERE periodo_id = :id AND pagado_en IS NOT NULL`, { id: per.id }, c))
      throw new HttpError(409, 'Ya se pagó al menos un recibo: la corrección va como novedad en la quincena siguiente.', 'estado');
    if (per.tipo === 'quincena' && await posteriorAprobada(c, per.quincena))
      throw new HttpError(409, 'Hay una quincena posterior aprobada: reábrela primero.', 'estado');
    const freno = await frenoCierre(c, per, true);
    if (freno) throw new HttpError(409, freno, 'cierre');
    const movs = await sel<{ id: number; prestamo_id: number; cuota_id: number; monto: string }>(`SELECT id::int, prestamo_id::int,
      cuota_id::int, monto::text FROM nomina.prestamo_movimientos WHERE periodo_id = :id AND tipo = 'cuota'`, { id: per.id }, c);
    for (const m of movs) {
      await ej(`UPDATE nomina.prestamo_cuotas SET cobrado = greatest(cobrado - :m, 0),
        estado = CASE WHEN cobrado - :m < monto - 0.004 THEN 'pendiente' ELSE estado END WHERE id = :k`, { m: m.monto, k: m.cuota_id }, c);
      await ej(`UPDATE nomina.prestamos SET saldo = saldo + :m, estado = CASE WHEN estado = 'saldado' THEN 'activo' ELSE estado END
        WHERE id = :pr`, { m: m.monto, pr: m.prestamo_id }, c);
    }
    await ej(`DELETE FROM nomina.prestamo_movimientos WHERE periodo_id = :id AND tipo = 'cuota'`, { id: per.id }, c);
    await regresarCorridas(c, per.id);
    await ej(`UPDATE nomina.novedades SET aplicada_periodo_id = NULL WHERE aplicada_periodo_id = :id`, { id: per.id }, c);
    await ej(`UPDATE nomina.novedades SET deleted_at = now(), deleted_by = :u WHERE origen_periodo_id = :id AND deleted_at IS NULL`, { id: per.id, u: q.uid }, c);
    const as = await uno<{ a: number | null }>(`SELECT asiento_id::int AS a FROM nomina.periodos WHERE id = :id`, { id: per.id }, c);
    await desasentarQuincena(c, as?.a ?? null, d.nota, q.uid);
    await ej(`UPDATE nomina.periodos SET estado = 'calculada', aprobado_por = NULL, aprobado_en = NULL, reabierto_por = :u,
      reabierto_en = now(), nota_reabrir = :nota, asiento_id = NULL WHERE id = :id`, { u: q.uid, nota: d.nota, id: per.id }, c);
    if (per.tipo === 'liquidacion') await bajaPorLiquidacion(c, per.id, false);
    return per;
  });
  await registrarLog(q.uid, 'reabrir_quincena', M, `Reabrió la ${nom(r)}. Nota: ${d.nota}`, p, { referencia: r.id });
  return { mensaje: `${titulo(nom(r))} reabierta: recalcúlala y vuelve a aprobarla.` };
}
