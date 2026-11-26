import { redondear2 } from '@ecovita/shared';
import type { CierreAnual, LineaCierreAnual } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, s, type Quien } from '../tesoreria/comun';
import { TF, historial, leer } from './periodos';

/**
 * Cierre anual (cpCierreAnualPropuesta / Aplicar / Revertir): los saldos del año de las cuentas de ingreso, costo y gasto
 * y el asiento que las deja en cero contra «Resultado del ejercicio» (patrimonio), con fecha del último día del año, en
 * el diario de cierre (Ajustes contables). Referencia «cierre:<año>», que el resto del sistema reconoce.
 */
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)

export async function propuestaCierre(q: Quien, fid: number, c?: Cliente): Promise<CierreAnual> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const f = await leer(TF, fid, c);
  if (!f) throw err('Año fiscal no encontrado.', 404);
  const cs = await sel<{ id: number; codigo: string; nombre: string; tipo: string; saldo: number }>(`SELECT cu.id::int AS id, coalesce(cu.codigo, '') AS codigo, cu.nombre, cu.tipo,
      round(sum(det.debe) - sum(det.haber), 2)::float AS saldo
    FROM contabilidad.asientos_detalle det JOIN contabilidad.asientos a ON a.id = det.asiento_id JOIN contabilidad.cuentas cu ON cu.id = det.cuenta_id
    WHERE a.estado = 'confirmado' AND a.deleted_at IS NULL AND det.deleted_at IS NULL AND a.fecha BETWEEN :d AND :h AND coalesce(a.referencia, '') NOT LIKE 'cierre:%'
      AND cu.tipo IN ('ingreso', 'costo', 'gasto')
    GROUP BY cu.id, cu.codigo, cu.nombre, cu.tipo HAVING abs(round(sum(det.debe) - sum(det.haber), 2)) > 0.004 ORDER BY cu.codigo`, { d: f.fecha_inicio, h: f.fecha_fin }, c);
  let td = 0, th = 0, ing = 0, gas = 0;
  const lineas: LineaCierreAnual[] = cs.map((x) => {
    if (x.tipo === 'ingreso') ing -= x.saldo; else gas += x.saldo;
    const debe = x.saldo < 0 ? -x.saldo : 0, haber = x.saldo > 0 ? x.saldo : 0;
    td += debe; th += haber;
    return { cuenta_id: x.id, codigo: x.codigo, nombre: x.nombre, tipo: x.tipo, debe: r2(debe), haber: r2(haber) };
  });
  const ctaId = await cfgNum('cuenta_resultado_ejercicio_id', 0, 0, 1e12), dId = await cfgNum('diario_cierre_id', 0, 0, 1e12);
  const cta = ctaId ? await uno<{ n: string }>(`SELECT coalesce(codigo, '') || ' — ' || nombre AS n FROM contabilidad.cuentas WHERE id = :id AND deleted_at IS NULL`, { id: ctaId }, c) : null;
  const dia = dId ? await uno<{ n: string }>(`SELECT coalesce(codigo, '') || ' — ' || nombre AS n FROM contabilidad.diarios WHERE id = :id AND deleted_at IS NULL`, { id: dId }, c) : null;
  return { fiscal: { id: f.id, nombre: f.nombre, fecha_fin: f.fecha_fin, estado: f.estado as 'abierto' | 'cerrado', cierre_asiento_id: f.cierre_asiento_id ? Number(f.cierre_asiento_id) : null },
    lineas, ingresos: r2(ing), costos_gastos: r2(gas), resultado: r2(ing - gas), total_debe: r2(td), total_haber: r2(th),
    cuenta_resultado: { id: cta ? ctaId : 0, nombre: cta?.n ?? '' }, diario: { id: dia ? dId : 0, nombre: dia?.n ?? '' } };
}

export async function aplicarCierre(q: Quien, fid: number, p: Peticion) {
  exigir(q, 'puede_cerrar_periodos', 'No tienes permiso para el cierre anual.');
  const r = await tx(async (c) => {
    const f = await leer(TF, fid, c, true);
    if (!f) throw err('Año fiscal no encontrado.', 404);
    if (f.estado !== 'abierto') throw err('El año fiscal está cerrado: reábrelo para hacer el cierre anual.');
    if (f.cierre_asiento_id) {
      const ya = await uno<{ numero: string; estado: string }>(`SELECT numero, estado FROM contabilidad.asientos WHERE id = :id`, { id: f.cierre_asiento_id }, c);
      if (ya?.estado === 'confirmado') throw err(`Este año ya tiene su asiento de cierre (${ya.numero}). Reviértelo primero si hay que rehacerlo.`);
    }
    const pr = await propuestaCierre(q, fid, c);
    if (!pr.lineas.length) throw err('Las cuentas de ingresos, costos y gastos ya están en cero: no hace falta asiento de cierre.');
    if (!pr.cuenta_resultado.id) throw err('Elige la cuenta «Resultado del ejercicio» (patrimonio) en Ajustes contables.');
    if (!pr.diario.id) throw err('Elige el «Diario para el cierre del año» en Ajustes contables.');
    const per = await periodoDe(f.fecha_fin, c);
    if (per.cerrado) throw err(`El período ${per.nombre} está cerrado. El asiento de cierre lleva fecha del último día del año: deja ese mes abierto hasta generarlo.`);
    const lineas = pr.lineas.map((l) => ({ cuenta: l.cuenta_id, desc: '', debe: l.debe, haber: l.haber })), dif = r2(pr.total_debe - pr.total_haber);
    if (dif > 0) lineas.push({ cuenta: pr.cuenta_resultado.id, desc: '', debe: 0, haber: dif });
    else if (dif < 0) lineas.push({ cuenta: pr.cuenta_resultado.id, desc: '', debe: -dif, haber: 0 });
    const desc = `Cierre del ejercicio «${f.nombre}»: ${pr.resultado >= 0 ? 'utilidad' : 'pérdida'} ${dinero(Math.abs(pr.resultado))}`.slice(0, 250);
    for (const l of lineas) l.desc = desc;
    const pre = (await uno<{ c: string }>(`SELECT coalesce(codigo, 'CI') AS c FROM contabilidad.diarios WHERE id = :id`, { id: pr.diario.id }, c))!.c;
    const numero = await siguienteNumero(pre, c);
    const aid = await nuevoAsiento(c, { numero, diario: pr.diario.id, fecha: f.fecha_fin, periodo: per.id, ref: `cierre:${fid}`, desc, monto: r2(Math.max(pr.total_debe, pr.total_haber)), uid: q.uid }, lineas);
    await ej(`UPDATE ${TF} SET cierre_asiento_id = :a, actualizado_en = now() WHERE id = :id`, { a: aid, id: fid }, c);
    await historial('fiscal', fid, 'cierre_anual', '', q.uid, { asiento: numero, resultado: pr.resultado }, c);
    return { id: aid, numero, mensaje: `Asiento de cierre ${numero}: ${pr.resultado >= 0 ? 'utilidad' : 'pérdida'} de ${dinero(Math.abs(pr.resultado))} pasada a «Resultado del ejercicio».` };
  });
  await registrarLog(q.uid, 'cierre_anual', 'contabilidad', r.mensaje, p, { referencia: fid });
  return { ok: true as const, ...r };
}

export async function revertirCierre(q: Quien, fid: number, motivo0: unknown, p: Peticion) {
  exigir(q, 'puede_reabrir_periodos', 'No tienes permiso para revertir el cierre anual.');
  const motivo = s(motivo0).trim();
  if (motivo.length < 5) throw err('Escribe el motivo (mínimo 5 letras).');
  const r = await tx(async (c) => {
    const f = await leer(TF, fid, c, true);
    if (!f) throw err('Año fiscal no encontrado.', 404);
    if (f.estado !== 'abierto') throw err('Reabre el año fiscal antes de revertir su cierre.');
    const aid = Number(f.cierre_asiento_id) || 0;
    if (!aid) throw err('Este año no tiene asiento de cierre.');
    const a = await uno<{ numero: string; fecha: string; estado: string }>(`SELECT numero, fecha::text AS fecha, estado FROM contabilidad.asientos WHERE id = :id`, { id: aid }, c);
    if (a?.estado === 'confirmado') {
      const per = await periodoDe(a.fecha, c);
      if (per.cerrado) throw err(`El período ${per.nombre} está cerrado. Reábrelo para revertir el cierre.`);
      await ej(`UPDATE contabilidad.asientos SET estado = 'cancelado', descripcion = coalesce(descripcion, '') || :n WHERE id = :id`,
        { n: ` [CANCELADO: cierre revertido · ${motivo.slice(0, 120)}]`, id: aid }, c);
    }
    await ej(`UPDATE ${TF} SET cierre_asiento_id = NULL, actualizado_en = now() WHERE id = :id`, { id: fid }, c);
    await historial('fiscal', fid, 'cierre_revertido', motivo, q.uid, { asiento: a?.numero ?? null }, c);
    return `Cierre ${a?.numero ?? ''} revertido: los saldos de ingresos y gastos del año vuelven a verse.`;
  });
  await registrarLog(q.uid, 'cierre_anual_revertir', 'contabilidad', `${r} Motivo: ${motivo}`, p, { referencia: fid });
  return { ok: true as const, mensaje: r };
}
