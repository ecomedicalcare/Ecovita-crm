import {
  ajusteLiqSchema, anularLiqSchema, aprobarLiqSchema, motivoNoAprobarLiq, nombreMesLiq, objecionLiqSchema, resolverObjecionSchema, totalesLiqHonorario,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import { dinero } from '../tesoreria/comun';
import type { Peticion } from '../acceso/registro';
import { exigir, idDe, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M, exigirGestionar } from './comun';
import { anularCompraLiq, crearCompraLiq, fijarComprobante } from './liq-compra';
import { aprueba, leerLiquidacion } from './liq-leer';

/**
 * Corregir, aprobar y anular una liquidación (hon-3a, L5–L7). Ajustes y objeciones solo antes de aprobar. Aprueba otra
 * persona con «Aprobar nómina», sin objeciones pendientes. Anular libera sus partes (vuelven a la producción). Todo a la
 * bitácora con el antes y el después.
 */
async function abierta(c: Cliente, id: number) {
  const l = await leerLiquidacion(id, c);
  await ej(`SELECT 1 FROM nomina.honorario_liquidaciones WHERE id = :id FOR UPDATE`, { id }, c);
  if (!['borrador', 'calculada'].includes(l.estado)) throw new HttpError(409, 'Ya está aprobada: no se puede corregir.', 'estado');
  return l;
}

/** Rehace los totales después de un ajuste manual (L7); la tasa es la del cálculo. */
async function retotalizar(c: Cliente, id: number) {
  const l = await leerLiquidacion(id, c);
  const s = await uno<{ m: number }>(`SELECT coalesce(sum(monto), 0)::float8 AS m FROM nomina.honorario_liq_lineas WHERE liquidacion_id = :id
    AND tipo = 'ajuste' AND deleted_at IS NULL`, { id }, c);
  const t = totalesLiqHonorario({ ...l, manuales: s!.m, tasa: l.retencion_pct });
  // hon-4b (P8): si cambian las cifras, el «Conforme» del médico ya no vale: lo vuelve a revisar
  await ej(`UPDATE nomina.honorario_liquidaciones SET complemento = :complemento, manuales = :manuales, bruto = :bruto, retencion = :retencion,
    neto = :neto, conforme_en = NULL WHERE id = :id`, { ...t, id }, c);
  return t;
}

export async function agregarAjuste(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const x = validar(ajusteLiqSchema, i);
  const r = await tx(async (c) => {
    const l = await abierta(c, x.liquidacion_id);
    await ej(`INSERT INTO nomina.honorario_liq_lineas (liquidacion_id, tipo, monto, motivo, creado_por) VALUES (:id, 'ajuste', :monto, :motivo, :u)`,
      { id: l.id, monto: x.monto, motivo: x.motivo, u: q.uid }, c);
    return { l, t: await retotalizar(c, l.id) };
  });
  await registrarLog(q.uid, 'ajuste_liquidacion_honorarios', M, `Ajuste de ${dinero(x.monto)} en ${r.l.numero} (${r.l.medico}): ${x.motivo}`, p,
    { referencia: r.l.id, antes: { bruto: r.l.bruto }, nuevos: { bruto: r.t.bruto } });
  return { mensaje: `Ajuste agregado. El bruto queda en ${dinero(r.t.bruto)}.` };
}

export async function quitarAjuste(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirGestionar(q);
  const lin = idDe(i.id);
  const r = await tx(async (c) => {
    const a = await uno<{ lid: number; monto: number; motivo: string; objecion_id: number | null }>(`SELECT liquidacion_id::int AS lid, monto::float8 AS monto,
      motivo, objecion_id::int FROM nomina.honorario_liq_lineas WHERE id = :lin AND tipo = 'ajuste' AND deleted_at IS NULL`, { lin }, c);
    if (!a) throw new HttpError(404, 'Ese ajuste ya no existe.', 'no_encontrado');
    const l = await abierta(c, a.lid);
    await ej(`UPDATE nomina.honorario_liq_lineas SET deleted_at = now(), deleted_by = :u WHERE id = :lin`, { lin, u: q.uid }, c);
    // Si resolvía una objeción, la objeción vuelve a quedar pendiente
    if (a.objecion_id) await ej(`UPDATE nomina.honorario_liq_lineas SET estado = 'pendiente', resolucion = NULL, resuelto_por = NULL, resuelto_en = NULL
      WHERE id = :o`, { o: a.objecion_id }, c);
    return { l, a, t: await retotalizar(c, l.id) };
  });
  await registrarLog(q.uid, 'quitar_ajuste_liquidacion_honorarios', M, `Quitó el ajuste de ${dinero(r.a.monto)} de ${r.l.numero} (${r.l.medico})`, p,
    { referencia: r.l.id, antes: r.a });
  return { mensaje: `Ajuste quitado. El bruto queda en ${dinero(r.t.bruto)}.` };
}

export async function agregarObjecion(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const x = validar(objecionLiqSchema, i);
  const l = await tx(async (c) => {
    const l = await abierta(c, x.liquidacion_id);
    await ej(`INSERT INTO nomina.honorario_liq_lineas (liquidacion_id, tipo, motivo, estudio, estado, creado_por)
      VALUES (:id, 'objecion', :motivo, :estudio, 'pendiente', :u)`, { id: l.id, motivo: x.motivo, estudio: x.estudio, u: q.uid }, c);
    return l;
  });
  await registrarLog(q.uid, 'objecion_liquidacion_honorarios', M, `Objeción de ${l.medico} en ${l.numero}: ${x.motivo}`, p, { referencia: l.id });
  return { mensaje: 'Objeción anotada. Resuélvala antes de aprobar.' };
}

export async function resolverObjecion(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const x = validar(resolverObjecionSchema, i);
  const r = await tx(async (c) => {
    const o = await uno<{ lid: number; estado: string; motivo: string }>(`SELECT liquidacion_id::int AS lid, estado, motivo FROM nomina.honorario_liq_lineas
      WHERE id = :id AND tipo = 'objecion' AND deleted_at IS NULL`, { id: x.id }, c);
    if (!o) throw new HttpError(404, 'Esa objeción ya no existe.', 'no_encontrado');
    if (o.estado !== 'pendiente') throw new HttpError(409, 'Esa objeción ya está resuelta.', 'estado');
    const l = await abierta(c, o.lid);
    await ej(`UPDATE nomina.honorario_liq_lineas SET estado = :estado, resolucion = :res, resuelto_por = :u, resuelto_en = now() WHERE id = :id`,
      { estado: x.estado, res: x.resolucion, u: q.uid, id: x.id }, c);
    if (x.estado === 'ajustada') await ej(`INSERT INTO nomina.honorario_liq_lineas (liquidacion_id, tipo, monto, motivo, objecion_id, creado_por)
      VALUES (:lid, 'ajuste', :monto, :motivo, :o, :u)`, { lid: l.id, monto: x.monto, motivo: `Objeción: ${x.resolucion}`.slice(0, 500), o: x.id, u: q.uid }, c);
    return { l, o, t: await retotalizar(c, l.id) };
  });
  await registrarLog(q.uid, 'resolver_objecion_honorarios', M, `Resolvió la objeción «${r.o.motivo}» de ${r.l.numero}: ${x.estado === 'ajustada'
    ? `ajuste de ${dinero(x.monto ?? 0)}` : 'se mantiene'}`, p, { referencia: r.l.id });
  return { mensaje: x.estado === 'ajustada' ? `Objeción resuelta con un ajuste. El bruto queda en ${dinero(r.t.bruto)}.` : 'Objeción resuelta: se mantiene.' };
}

/** L5 + L9 + L10: otra persona aprueba; se fija el comprobante y se crea la compra del médico con su asiento. */
export async function aprobarLiquidacion(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Aprobar pide el permiso «Aprobar nómina».');
  const x = validar(aprobarLiqSchema, i);
  const r = await tx(async (c) => {
    await ej(`SELECT 1 FROM nomina.honorario_liquidaciones WHERE id = :id FOR UPDATE`, { id: x.id }, c);
    const l = await leerLiquidacion(x.id, c);
    const no = motivoNoAprobarLiq(l, q.uid, aprueba(q));
    if (no) throw new HttpError(409, no, 'aprobar');
    const k = await fijarComprobante(c, l, x);
    const compra = await crearCompraLiq(c, l, k, q.uid);
    await ej(`UPDATE nomina.honorario_liquidaciones SET estado = 'aprobada', aprobada_por = :u, aprobada_en = now(), ncf = :ncf, ncf_origen = :origen,
      ncf_tipo_id = :tipo, secuencia_id = :sec, rnc = coalesce(rnc, :rnc), compra_id = :cid WHERE id = :id`, { ...k, id: x.id, u: q.uid, cid: compra.id }, c);
    return { l, k, compra };
  });
  const { l, k, compra } = r;
  await registrarLog(q.uid, 'aprobar_liquidacion_honorarios', M, `Aprobó ${l.numero} de ${l.medico}, ${nombreMesLiq(l.mes)}: neto ${dinero(l.neto)}, `
    + `NCF ${k.ncf}${k.origen === 'clinica' ? ' (B11 de la clínica)' : ''}, compra ${compra.numero}`, p,
    { referencia: x.id, nuevos: { bruto: l.bruto, retencion: l.retencion, neto: l.neto, ncf: k.ncf, compra: compra.numero } });
  const asiento = compra.asiento ? ` Asiento ${compra.asiento}.` : compra.aviso ? ` ${compra.aviso}` : '';
  return { mensaje: `Liquidación aprobada: ${dinero(l.neto)} neto para ${l.medico}. Comprobante ${k.ncf}, compra ${compra.numero}.${asiento}` };
}

export async function anularLiquidacion(q: Quien, i: unknown, p: Peticion) {
  const x = validar(anularLiqSchema, i);
  const l = await tx(async (c) => {
    await ej(`SELECT 1 FROM nomina.honorario_liquidaciones WHERE id = :id FOR UPDATE`, { id: x.id }, c);
    const l = await leerLiquidacion(x.id, c);
    if (l.estado === 'anulada') throw new HttpError(409, 'Ya estaba anulada.', 'estado');
    if (l.estado === 'pagada') throw new HttpError(409, 'Ya está pagada: no se anula.', 'estado');
    // Una aprobada la anula quien aprueba; un borrador o una calculada, quien gestiona
    if (l.estado === 'aprobada') {
      exigir(q, 'puede_aprobar_nomina', 'Anular una aprobada pide el permiso «Aprobar nómina».');
      await anularCompraLiq(c, l, q.uid, x.motivo);
    } else exigirGestionar(q);
    await ej(`UPDATE nomina.honorario_liquidaciones SET estado = 'anulada', anulada_por = :u, anulada_en = now(), motivo_anulacion = :m WHERE id = :id`,
      { id: x.id, u: q.uid, m: x.motivo }, c);
    await ej(`UPDATE nomina.honorario_liq_partes SET liberada = true WHERE liquidacion_id = :id`, { id: x.id }, c);
    return l;
  });
  await registrarLog(q.uid, 'anular_liquidacion_honorarios', M, `Anuló ${l.numero} de ${l.medico}, ${nombreMesLiq(l.mes)}: ${x.motivo}`, p,
    { referencia: x.id, antes: { estado: l.estado, neto: l.neto } });
  return { mensaje: `Liquidación anulada: sus partes vuelven a la producción${l.compra_id ? ' y su compra quedó anulada' : ''}.` };
}
