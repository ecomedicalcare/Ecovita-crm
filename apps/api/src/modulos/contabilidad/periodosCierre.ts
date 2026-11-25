import type { CheckCierre, RevisionCierre } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, s, type Quien } from '../tesoreria/comun';
import { propuestaCierre } from './cierreAnual';
import { TC, TF, VIVO_P, historial, leer } from './periodos';

/**
 * Cerrar y reabrir (cpRevisarCierre, cpContableCerrar/Abrir, cpFiscalCerrar/Abrir). Antes de cerrar se revisa el período
 * (borradores, asientos que no cuadran, gastos, compras, cobros de citas y movimientos sin asiento): las advertencias no
 * impiden cerrar si se marca «Cerrar de todos modos», y quedan en el historial. Reabrir exige motivo (mínimo 5 letras).
 * Mejora sobre el CRM: también revisa las facturas de compra sin asiento y cada punto lleva a donde se arregla.
 */
type C = Cliente;
const n1 = async (sql: string, p: Record<string, unknown>, c?: C) => (await uno<{ n: number; m: number }>(sql, p, c)) ?? { n: 0, m: 0 };

export async function revisarCierre(q: Quien, id: number, c?: C): Promise<RevisionCierre> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const x = await leer(TC, id, c);
  if (!x) throw err('Período no encontrado.', 404);
  const p = { d: x.fecha_inicio, h: x.fecha_fin }, checks: CheckCierre[] = [];
  const add = (estado: CheckCierre['estado'], clave: string, titulo: string, detalle = '', n = 0, monto = 0, ruta: string | null = null) =>
    checks.push({ estado, clave, titulo, detalle, n, monto: Math.round(monto * 100) / 100, ruta });
  const enRango = `deleted_at IS NULL AND fecha BETWEEN :d AND :h`, asientos = `/contabilidad?tab=asientos&desde=${p.d}&hasta=${p.h}`;
  const b = await n1(`SELECT count(*)::int AS n, 0 AS m FROM contabilidad.asientos WHERE estado = 'borrador' AND ${enRango}`, p, c);
  if (b.n) add('warn', 'borradores', `${b.n} asiento(s) en borrador`, 'Confírmalos o bórralos. Si cierras así, quedan sin contabilizar hasta que se reabra.', b.n, 0, `${asientos}&estado=borrador`);
  else add('ok', 'borradores', 'Sin asientos en borrador');
  const t = (await uno<{ n: number; d: number; h: number }>(`SELECT count(*)::int AS n, coalesce(sum(total_debe), 0)::float AS d, coalesce(sum(total_haber), 0)::float AS h
      FROM contabilidad.asientos WHERE estado = 'confirmado' AND ${enRango}`, p, c))!;
  const desc = await n1(`SELECT count(*)::int AS n, 0 AS m FROM (SELECT a.id FROM contabilidad.asientos a LEFT JOIN contabilidad.asientos_detalle det ON det.asiento_id = a.id AND det.deleted_at IS NULL
      WHERE a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha BETWEEN :d AND :h GROUP BY a.id
      HAVING round(coalesce(sum(det.debe), 0) - coalesce(sum(det.haber), 0), 2) <> 0 OR count(det.id) < 2) x`, p, c);
  if (desc.n) add('warn', 'cuadre', `${desc.n} asiento(s) confirmados no cuadran o tienen menos de 2 líneas`, 'Revísalos en el Libro diario antes de cerrar.', desc.n, 0, asientos);
  else add('ok', 'cuadre', 'Todos los asientos confirmados cuadran', `${t.n} asiento(s) · Debe ${dinero(t.d)} = Haber ${dinero(t.h)}`, t.n, t.d);
  const g = await n1(`SELECT count(*)::int AS n, coalesce(sum(total), 0)::float AS m FROM contabilidad.gastos WHERE ${enRango} AND coalesce(estatus, 'activo') = 'activo' AND estado = 'pagado' AND asiento_id IS NULL`, p, c);
  if (g.n) add('warn', 'gastos', `${g.n} gasto(s) pagados sin asiento`, 'Ábrelos y elige de dónde salió el dinero para que se contabilicen.', g.n, g.m, '/tesoreria?tab=gastos');
  else add('ok', 'gastos', 'Todos los gastos pagados tienen asiento');
  const gp = await n1(`SELECT count(*)::int AS n, coalesce(sum(total), 0)::float AS m FROM contabilidad.gastos WHERE ${enRango} AND coalesce(estatus, 'activo') = 'activo' AND estado = 'pendiente'`, p, c);
  if (gp.n) add('info', 'pendientes', `${gp.n} gasto(s) del período siguen por pagar`, 'No impide cerrar: se pagan después con la fecha del pago.', gp.n, gp.m, '/tesoreria?tab=cxp');
  const cf = await n1(`SELECT count(*)::int AS n, coalesce(sum(total), 0)::float AS m FROM compras.facturas WHERE ${enRango} AND estado <> 'anulada' AND asiento_id IS NULL`, p, c);
  if (cf.n) add('warn', 'compras', `${cf.n} factura(s) de compra sin asiento`, 'Falta la cuenta de Proveedores por pagar o del gasto en Ajustes de Compras.', cf.n, cf.m, '/compras');
  const ci = await n1(`SELECT count(*)::int AS n, coalesce(sum(coalesce(monto_pagado, costo_final)), 0)::float AS m FROM agenda.citas WHERE deleted_at IS NULL AND pagado_at IS NOT NULL
      AND asiento_id IS NULL AND estado NOT IN ('cancelada', 'no_show') AND coalesce(costo_final, 0) > 0 AND (pagado_at AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d AND :h`, p, c);
  if (ci.n) add('warn', 'cobros', `${ci.n} cobro(s) de citas sin asiento`, 'Falta configuración contable (cuenta del ítem o de la caja/banco).', ci.n, ci.m, '/contabilidad');
  else add('ok', 'cobros', 'Todos los cobros de citas tienen asiento');
  for (const [k, tabla, lbl] of [['caja', 'contabilidad.caja_chica_movimientos', 'caja'], ['banco', 'contabilidad.banco_movimientos', 'banco']] as const) {
    const m = await n1(`SELECT count(*)::int AS n, coalesce(sum(monto), 0)::float AS m FROM ${tabla} WHERE ${enRango} AND origen = 'manual' AND asiento_id IS NULL`, p, c);
    if (m.n) add('warn', `mov_${k}`, `${m.n} movimiento(s) de ${lbl} registrados a mano sin asiento`, `El saldo de la ${lbl} y la contabilidad no coinciden por ellos: usa «Contabilizar».`, m.n, m.m, '/tesoreria');
  }
  const ant = await n1(`SELECT count(*)::int AS n, 0 AS m FROM ${TC} WHERE ${VIVO_P} AND coalesce(estado, 'abierto') = 'abierto' AND fecha_fin < :d`, p, c);
  if (ant.n) add('info', 'orden', `${ant.n} período(s) anteriores siguen abiertos`, 'Lo normal es cerrar en orden, pero no es obligatorio.', ant.n);
  return { periodo: { id: x.id, nombre: x.nombre, fecha_inicio: x.fecha_inicio, fecha_fin: x.fecha_fin, estado: x.estado as 'abierto' | 'cerrado' },
    checks, advertencias: checks.filter((z) => z.estado === 'warn').length };
}

async function cerrarContableEn(q: Quien, id: number, motivo: string, forzar: boolean, c: C) {
  const x = await leer(TC, id, c, true);
  if (!x) throw err('Período no encontrado.', 404);
  if (x.estado !== 'abierto') throw err(`«${x.nombre}» ya está cerrado.`);
  const rev = await revisarCierre(q, id, c);
  if (rev.advertencias && !forzar) throw err(`Hay ${rev.advertencias} advertencia(s). Revísalas o marca «Cerrar de todos modos».`, 409, 'advertencias');
  await ej(`UPDATE ${TC} SET estado = 'cerrado', closed_at = now(), closed_by = :u, motivo_cierre = :m, actualizado_en = now() WHERE id = :id AND coalesce(estado, 'abierto') = 'abierto'`,
    { u: q.uid, m: motivo.slice(0, 500), id }, c);
  const adv = rev.checks.filter((z) => z.estado === 'warn').map((z) => z.titulo);
  await historial('contable', id, 'cerrar', motivo, q.uid, adv.length ? { advertencias: adv } : undefined, c);
  return { nombre: x.nombre, advertencias: rev.advertencias };
}

export async function accionPeriodo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0, a = s(i.accion), motivo = s(i.motivo).trim(), forzar = i.forzar === true;
  const r = await tx(async (c) => {
    if (a === 'cerrar') {
      exigir(q, 'puede_cerrar_periodos', 'No tienes permiso para cerrar períodos.');
      const x = await cerrarContableEn(q, id, motivo, forzar, c);
      return `Período «${x.nombre}» cerrado${x.advertencias ? ` con ${x.advertencias} advertencia(s) anotadas` : ''}.`;
    }
    if (a === 'reabrir') {
      exigir(q, 'puede_reabrir_periodos', 'No tienes permiso para reabrir períodos.');
      if (motivo.length < 5) throw err('Escribe el motivo para reabrir (mínimo 5 letras): queda en el historial.');
      const x = await leer(TC, id, c, true);
      if (!x) throw err('Período no encontrado.', 404);
      if (x.estado === 'abierto') throw err(`«${x.nombre}» ya está abierto.`);
      const f = x.periodo_fiscal_id ? await leer(TF, Number(x.periodo_fiscal_id), c) : null;
      if (f && f.estado !== 'abierto') throw err(`El año fiscal «${f.nombre}» está cerrado: reabre el año primero.`);
      const post = (await sel<{ nombre: string }>(`SELECT nombre FROM ${TC} WHERE ${VIVO_P} AND coalesce(estado, 'abierto') <> 'abierto' AND fecha_inicio > :f ORDER BY fecha_inicio`, { f: x.fecha_fin }, c)).map((z) => z.nombre).join(', ');
      if (post && !forzar) throw err(`Hay períodos posteriores cerrados (${post}). Para reabrir este de todos modos, marca la excepción.`, 409, 'posteriores');
      await ej(`UPDATE ${TC} SET estado = 'abierto', closed_at = NULL, closed_by = NULL, actualizado_en = now() WHERE id = :id`, { id }, c);
      await historial('contable', id, 'reabrir', motivo, q.uid, post ? { excepcion_posteriores_cerrados: post } : undefined, c);
      return `Período «${x.nombre}» reabierto.`;
    }
    if (a === 'cerrar_fiscal') {
      exigir(q, 'puede_cerrar_periodos', 'No tienes permiso para cerrar períodos.');
      const f = await leer(TF, id, c, true);
      if (!f) throw err('Año fiscal no encontrado.', 404);
      if (f.estado !== 'abierto') throw err('El año fiscal ya está cerrado.');
      const abiertos = await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM ${TC} WHERE ${VIVO_P} AND periodo_fiscal_id = :id AND coalesce(estado, 'abierto') = 'abierto' ORDER BY fecha_inicio`, { id }, c);
      if (abiertos.length && i.cerrar_meses !== true) throw err(`${abiertos.length} período(s) del año siguen abiertos. Ciérralos o marca «Cerrar también los meses abiertos».`, 409, 'meses');
      const avisos: string[] = [];
      for (const m of abiertos) { const z = await cerrarContableEn(q, m.id, `Cierre del año fiscal ${f.nombre}`, forzar, c); if (z.advertencias) avisos.push(`${z.nombre}: ${z.advertencias} advertencia(s)`); }
      let sinCierre = false;
      if (!f.cierre_asiento_id && (await cfgNum('cuenta_resultado_ejercicio_id', 0, 0, 1e12)) > 0) {
        const pr = await propuestaCierre(q, id, c);
        sinCierre = Math.abs(pr.resultado) > 0.004 || pr.lineas.length > 0;
        if (sinCierre && !forzar) throw err('Falta el asiento de cierre del año (ingresos y gastos contra el resultado). Genéralo con «Cierre anual», o marca «Cerrar de todos modos».', 409, 'cierre_anual');
      }
      await ej(`UPDATE ${TF} SET estado = 'cerrado', closed_at = now(), closed_by = :u, motivo_cierre = :m, actualizado_en = now() WHERE id = :id`, { u: q.uid, m: motivo.slice(0, 500), id }, c);
      await historial('fiscal', id, 'cerrar', motivo, q.uid, { meses_cerrados_ahora: abiertos.length, avisos, sin_asiento_cierre: sinCierre }, c);
      return `Año fiscal «${f.nombre}» cerrado${abiertos.length ? ` (y ${abiertos.length} período(s) con él)` : ''}.`;
    }
    if (a === 'reabrir_fiscal') {
      exigir(q, 'puede_reabrir_periodos', 'No tienes permiso para reabrir períodos.');
      if (motivo.length < 5) throw err('Escribe el motivo para reabrir el año (mínimo 5 letras).');
      const f = await leer(TF, id, c, true);
      if (!f) throw err('Año fiscal no encontrado.', 404);
      if (f.estado === 'abierto') throw err('El año fiscal ya está abierto.');
      await ej(`UPDATE ${TF} SET estado = 'abierto', closed_at = NULL, closed_by = NULL, actualizado_en = now() WHERE id = :id`, { id }, c);
      await historial('fiscal', id, 'reabrir', motivo, q.uid, undefined, c);
      return `Año fiscal «${f.nombre}» reabierto: sus meses siguen como estaban.`;
    }
    throw err('Acción no reconocida.');
  });
  await registrarLog(q.uid, `periodo_${a}`, 'contabilidad', r + (motivo ? ` Motivo: ${motivo}` : ''), p, { referencia: id });
  return { ok: true as const, mensaje: r };
}
