import { cuotasNecesarias, nombreQuincena, prestamoSchema, quincenaDe, sumarQuincenas, tablaCuotas } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { PoolClient } from 'pg';
import type { Peticion } from '../acceso/registro';
import { revertirAsiento } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, r2 } from '../tesoreria/comun';
import { mover } from '../tesoreria/gastoContab';
import { exigir, exigirEditar, hoyRD, idDe, puede, validar, type Quien } from './comun';
import { leerPrestamo, noEsSuyo } from './prestamos-dinero';
import { topeEmpleado } from './prestamos-leer';

/**
 * Registrar, aprobar o rechazar, pausar una cuota y anular préstamos y avances (nom-2, §3.3). Sin intereses (D3); el
 * avance es una sola cuota (D4). La cuota no pasa del 30 % del neto de la quincena contando las de otros préstamos; si no
 * cabe, se proponen más cuotas. A los médicos por honorarios solo se les registra: se descuenta en su liquidación (hon-3).
 */
const M = 'nomina';

export async function crearPrestamo(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(prestamoSchema, i);
  const e = await uno<{ nombre: string; estado: string; tipo: string; usuario: number | null }>(`SELECT nombres || ' ' || apellidos AS nombre, estado, tipo, usuario_id::int AS usuario
    FROM nomina.empleados WHERE id = :id AND deleted_at IS NULL`, { id: d.empleado_id });
  if (!e) throw new HttpError(404, 'Empleado no encontrado.', 'empleado_id');
  if (e.usuario === q.uid) throw new HttpError(403, 'No registras préstamos a tu nombre: los registra otra persona (control interno).', 'propia');
  if (e.estado !== 'activo') throw new HttpError(400, 'Ese empleado está de baja: no se le prestan fondos.', 'empleado_id');
  if (d.primera < quincenaDe(hoyRD())) throw new HttpError(400, 'La primera cuota no puede caer en una quincena que ya pasó.', 'primera');
  const tabla = tablaCuotas(d.monto, d.cuotas, d.primera);
  const t = e.tipo !== 'honorarios' ? await topeEmpleado(d.empleado_id) : null;
  if (t && !t.salario) throw new HttpError(400, 'El empleado no tiene salario registrado: agrégalo en su ficha antes de prestarle.', 'empleado_id');
  const id = await tx(async (c) => {
    // El empleado queda bloqueado: dos préstamos registrados a la vez no pasan juntos el 30 %
    await uno(`SELECT id FROM nomina.empleados WHERE id = :e FOR UPDATE`, { e: d.empleado_id }, c);
    if (t) {
      // Lo que ya se le descuenta en cada quincena por otros préstamos vigentes
      const carga = await sel<{ q: string; m: number }>(`SELECT to_char(k.quincena, 'YYYY-MM-DD') AS q, sum(k.monto - k.cobrado)::float AS m
        FROM nomina.prestamo_cuotas k JOIN nomina.prestamos p ON p.id = k.prestamo_id
        WHERE p.empleado_id = :e AND p.estado IN ('registrado', 'aprobado', 'activo') AND p.deleted_at IS NULL AND k.estado = 'pendiente' GROUP BY k.quincena`, { e: d.empleado_id }, c);
      const otra = Math.max(0, ...tabla.map((k) => carga.find((x) => x.q === k.quincena)?.m ?? 0));
      // La última cuota puede llevar el centavo de ajuste: se compara la mayor
      const libre = r2(t.cuota_max - otra), cuota = Math.max(...tabla.map((k) => k.monto));
      if (cuota > libre + 0.004) {
        const n = cuotasNecesarias(d.monto, libre);
        const salida = n && n <= 120 ? ` Con ${n} cuotas de ${dinero(r2(d.monto / n))} sí cabe${d.tipo === 'avance' ? ' (regístralo como préstamo)' : ''}.` : ' No le queda espacio para otra cuota.';
        throw new HttpError(400, `La cuota (${dinero(cuota)}) pasa del 30 % del neto de la quincena: le quedan ${dinero(Math.max(0, libre))}.${salida}`, 'cuotas');
      }
    }
    const nid = (await uno<{ id: number }>(`INSERT INTO nomina.prestamos (empleado_id, tipo, monto, cuotas, primera, saldo, motivo, registrado_por)
      VALUES (:e, :t, :m, :n, :p, :m, :mo, :u) RETURNING id::int`, { e: d.empleado_id, t: d.tipo, m: d.monto, n: d.cuotas, p: d.primera, mo: d.motivo, u: q.uid }, c))!.id;
    for (const k of tabla) await ej(`INSERT INTO nomina.prestamo_cuotas (prestamo_id, numero, quincena, monto) VALUES (:id, :n, :q, :m)`, { id: nid, n: k.numero, q: k.quincena, m: k.monto }, c);
    return nid;
  });
  const que = d.tipo === 'avance' ? 'Avance' : 'Préstamo';
  await registrarLog(q.uid, 'registrar_prestamo', M, `${que} de ${dinero(d.monto)} a ${e.nombre} en ${d.cuotas} cuota(s)`, p, { referencia: id });
  return { id, mensaje: `${que} registrado. Queda por aprobar.${e.tipo === 'honorarios' ? ' Al médico se le descuenta en su liquidación de honorarios.' : ''}` };
}

export async function revisarPrestamo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede aprobar o rechazar préstamos.');
  const id = idDe(i.id), aprobar = i.decision === 'aprobar', nota = String(i.nota ?? '').trim().slice(0, 300) || null;
  if (!aprobar && !nota) throw new HttpError(400, 'Escribe por qué se rechaza.', 'nota');
  const r = await tx(async (c) => {
    const pr = await leerPrestamo(c, id);
    if (pr.estado !== 'registrado') throw new HttpError(409, 'Ese préstamo ya fue revisado.', 'estado');
    noEsSuyo(pr, q.uid);
    const reg = await uno<{ u: number | null }>(`SELECT registrado_por::int AS u FROM nomina.prestamos WHERE id = :id`, { id }, c);
    if (reg?.u === q.uid) throw new HttpError(403, 'No puedes aprobar ni rechazar un préstamo que registraste tú: tiene que hacerlo otra persona.', 'propia');
    await ej(`UPDATE nomina.prestamos SET estado = :e, nota_estado = :n, aprobado_por = :u, aprobado_en = now() WHERE id = :id`,
      { e: aprobar ? 'aprobado' : 'rechazado', n: nota, u: q.uid, id }, c);
    return pr;
  });
  await registrarLog(q.uid, aprobar ? 'aprobar_prestamo' : 'rechazar_prestamo', M, `Préstamo #${id} de ${r.empleado} ${aprobar ? 'aprobado' : `rechazado: ${nota}`}`, p, { referencia: id });
  return { mensaje: aprobar ? 'Préstamo aprobado. Falta desembolsarlo desde Tesorería.' : 'Préstamo rechazado.' };
}

/** Renumera las cuotas de un préstamo por fecha (en dos pasos para no chocar con la llave única). */
async function renumerar(c: PoolClient, id: number) {
  await ej(`UPDATE nomina.prestamo_cuotas SET numero = -numero WHERE prestamo_id = :id`, { id }, c);
  await ej(`UPDATE nomina.prestamo_cuotas k SET numero = x.n FROM (SELECT id, row_number() OVER (ORDER BY quincena) AS n
    FROM nomina.prestamo_cuotas WHERE prestamo_id = :id) x WHERE k.id = x.id`, { id }, c);
}

/**
 * Pasa una cuota al final de la tabla del préstamo y renumera por fecha (pausar, o la cuota que no cupo en la quincena: D4).
 * Con `periodo` (la corrida que la movió al aprobar) guarda de dónde salió, para regresarla al reabrir (FIN-6).
 */
export async function alFinal(c: PoolClient, id: number, numero: number, periodo?: number) {
  const ult = (await uno<{ q: string }>(`SELECT to_char(max(quincena), 'YYYY-MM-DD') AS q FROM nomina.prestamo_cuotas WHERE prestamo_id = :id`, { id }, c))!.q;
  await ej(`UPDATE nomina.prestamo_cuotas SET corrida_de = CASE WHEN :per::bigint IS NULL THEN corrida_de ELSE quincena END,
      corrida_periodo_id = coalesce(:per::bigint, corrida_periodo_id), quincena = :q WHERE prestamo_id = :id AND numero = :n`,
  { q: sumarQuincenas(ult, 1), id, n: numero, per: periodo ?? null }, c);
  await renumerar(c, id);
}

/** FIN-6 (nom-9b): al reabrir una corrida, las cuotas que ella pasó al final vuelven a su quincena. */
export async function regresarCorridas(c: PoolClient, periodo: number) {
  const ks = await sel<{ prestamo_id: number }>(`UPDATE nomina.prestamo_cuotas SET quincena = corrida_de, corrida_de = NULL, corrida_periodo_id = NULL
    WHERE corrida_periodo_id = :per AND estado = 'pendiente' AND cobrado = 0 RETURNING prestamo_id::int`, { per: periodo }, c);
  for (const id of new Set(ks.map((k) => k.prestamo_id))) await renumerar(c, id);
}

/** Pausa la próxima cuota pendiente: pasa al final de la tabla. */
export async function pausarCuota(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  const r = await tx(async (c) => {
    const pr = await leerPrestamo(c, id);
    if (pr.estado !== 'activo') throw new HttpError(409, 'Solo se pausa una cuota de un préstamo activo.', 'estado');
    // nom-9 (Carlos 15-dic-2026): nadie pausa la cuota de su propio préstamo
    if (pr.deudor === q.uid) throw new HttpError(403, 'Es tu préstamo: la cuota la pausa otra persona.', 'propia');
    const k = await uno<{ numero: number; q: string }>(`SELECT numero, to_char(quincena, 'YYYY-MM-DD') AS q FROM nomina.prestamo_cuotas
      WHERE prestamo_id = :id AND estado = 'pendiente' AND cobrado = 0 ORDER BY quincena LIMIT 1`, { id }, c);
    if (!k) throw new HttpError(409, 'No hay una cuota pendiente para pausar.', 'cuota');
    await alFinal(c, id, k.numero);
    return { pr, q: k.q };
  });
  await registrarLog(q.uid, 'pausar_cuota', M, `Cuota de la ${nombreQuincena(r.q)} del préstamo #${id} pasada al final`, p, { referencia: id });
  return { mensaje: `La cuota de la ${nombreQuincena(r.q)} pasó al final de la tabla.` };
}

/** Anula: sin dinero, quien prepara la nómina; desembolsado, quien paga la nómina y solo sin cuotas cobradas ni abonos. */
export async function anularPrestamo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id), nota = String(i.nota ?? '').trim().slice(0, 300);
  if (!nota) throw new HttpError(400, 'Escribe por qué se anula.', 'nota');
  const r = await tx(async (c) => {
    const pr = await leerPrestamo(c, id);
    if (!['registrado', 'aprobado', 'activo'].includes(pr.estado)) throw new HttpError(409, 'Ese préstamo ya está cerrado.', 'estado');
    noEsSuyo(pr, q.uid);
    if (pr.estado === 'activo') {
      if (!puede(q, 'puede_pagar_nomina')) throw new HttpError(403, 'Un préstamo ya desembolsado solo lo anula quien paga la nómina.', 'sin_permiso');
      const uso = await uno<{ n: number }>(`SELECT (SELECT count(*) FROM nomina.prestamo_cuotas WHERE prestamo_id = :id AND cobrado > 0)
        + (SELECT count(*) FROM nomina.prestamo_movimientos WHERE prestamo_id = :id AND tipo IN ('abono', 'cuota')) AS n`, { id }, c);
      if (Number(uso?.n)) throw new HttpError(409, 'Ya tiene cuotas cobradas o abonos: no se anula. Sáldalo con un abono.', 'estado');
      const m = await uno<{ ot: 'caja' | 'banco'; oi: number; a: number | null; monto: number }>(`SELECT origen_tipo AS ot, origen_id::int AS oi,
          asiento_id::int AS a, monto::float FROM nomina.prestamo_movimientos WHERE prestamo_id = :id AND tipo = 'desembolso'`, { id }, c);
      if (m) {
        if (m.a) await revertirAsiento(c, m.a, `préstamo anulado: ${nota}`, q.uid);
        // La devolución lleva el asiento del desembolso que revierte, para conciliar la caja o el banco
        await mover(c, m.ot, m.oi, m.monto, hoyRD(), `Reversión del préstamo #${id} de ${pr.empleado} — ${nota}`, null, q.uid, m.a);
        await ej(`INSERT INTO nomina.prestamo_movimientos (prestamo_id, tipo, fecha, monto, origen_tipo, origen_id, asiento_id, nota, creado_por)
          VALUES (:id, 'anulacion', :f, :m, :ot, :oi, :a, :n, :u)`, { id, f: hoyRD(), m: m.monto, ot: m.ot, oi: m.oi, a: m.a, n: nota, u: q.uid }, c);
      }
    }
    await ej(`UPDATE nomina.prestamos SET estado = 'anulado', nota_estado = :n, saldo = 0 WHERE id = :id`, { id, n: nota }, c);
    await ej(`DELETE FROM nomina.prestamo_cuotas WHERE prestamo_id = :id AND estado <> 'cobrada'`, { id }, c);
    return pr;
  });
  await registrarLog(q.uid, 'anular_prestamo', M, `Préstamo #${id} de ${r.empleado} anulado: ${nota}`, p, { referencia: id });
  return { mensaje: r.estado === 'activo' ? 'Préstamo anulado: el dinero volvió a la caja o al banco y se revirtió su asiento.' : 'Préstamo anulado.' };
}
