import { type DetalleLiquidacion, NOMBRE_CAUSA, anularLiquidacionSchema, dgtLiquidacionSchema, plazoDgt, quincenaDe, salidaSchema, sumarDiasF } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { PoolClient } from 'pg';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirEditar, hoyRD, validar, type Quien } from './comun';
import { armarLiquidacion } from './liquidacion-datos';
import { candadoQuincenas, guardar } from './quincenas-escribir';

/**
 * Salidas y liquidación (nom-8, D1, D5 y D9 de docs/propuesta-nom-salidas.md, Carlos 15-dic-2026).
 * - Registrar la salida crea la liquidación calculada; mientras no se apruebe se corrige o se anula.
 * - Al anular, el empleado vuelve a activo y se borra la salida. Aprobar, reabrir y pagar son los de la quincena.
 */
const M = 'nomina';

/** Calcula la liquidación y anota desde qué quincena la paga (las quincenas lo dejan fuera desde ahí). */
async function calcular(c: PoolClient, periodo: number, uid: number) {
  const a = await armarLiquidacion(periodo, c);
  await guardar(c, periodo, a);
  await ej(`UPDATE nomina.liquidaciones SET desde_quincena = :d::date, detalle = :det::jsonb WHERE periodo_id = :periodo AND deleted_at IS NULL`,
    { d: a.desde, det: JSON.stringify(a.detalle), periodo }, c);
  await ej(`UPDATE nomina.periodos SET calculado_por = :uid, calculado_en = now() WHERE id = :periodo`, { uid, periodo }, c);
  return a;
}

/** Registra la salida (o corrige sus datos si la liquidación sigue calculada) y calcula la liquidación. */
export async function guardarSalida(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(salidaSchema, i);
  if (d.salida > sumarDiasF(hoyRD(), 90)) throw new HttpError(400, 'El último día no puede pasar de 90 días desde hoy.', 'salida');
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    const e = await uno<{ nombre: string; ingreso: string; estado: string; tipo: string }>(`SELECT nombres || ' ' || apellidos AS nombre, ingreso::text, estado, tipo
      FROM nomina.empleados WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id: d.empleado }, c);
    if (!e) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'empleado');
    if (e.tipo === 'honorarios') throw new HttpError(400, 'Los médicos por honorarios no se liquidan por nómina.', 'empleado');
    if (d.salida < e.ingreso) throw new HttpError(400, `El último día es antes del ingreso (${e.ingreso}).`, 'salida');
    const abierta = await uno<{ id: number; periodo: number; estado: string }>(`SELECT l.id::int, l.periodo_id::int AS periodo, p.estado
      FROM nomina.liquidaciones l JOIN nomina.periodos p ON p.id = l.periodo_id WHERE l.empleado_id = :e AND l.deleted_at IS NULL AND p.estado <> 'pagada'`, { e: d.empleado }, c);
    if (d.id ? abierta?.periodo !== d.id : abierta) throw new HttpError(409, d.id ? 'Esa liquidación ya no está abierta.' : `${e.nombre} ya tiene una liquidación en curso.`, 'liquidacion');
    if (abierta && abierta.estado !== 'calculada') throw new HttpError(409, 'La liquidación ya está aprobada: para cambiarla, reábrela con una nota.', 'estado');
    if (!d.id && e.estado !== 'activo') throw new HttpError(409, `${e.nombre} ya está de baja.`, 'estado');
    const pagada = await uno<{ q: string }>(`SELECT to_char(p.quincena, 'YYYY-MM-DD') AS q FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
      WHERE r.empleado_id = :e AND p.tipo = 'quincena' AND p.estado <> 'calculada' AND p.quincena > :q::date ORDER BY p.quincena DESC LIMIT 1`, { e: d.empleado, q: quincenaDe(d.salida) }, c);
    if (pagada) throw new HttpError(409, `Ya cobró una quincena posterior a la salida (${pagada.q}): reábrela o corrige el último día.`, 'salida');
    const motivo = `${NOMBRE_CAUSA[d.causa]}: ${d.motivo}`;
    await ej(`UPDATE nomina.empleados SET salida = :s, motivo_salida = :m, actualizado_en = now() WHERE id = :id`, { s: d.salida, m: motivo, id: d.empleado }, c);
    const campos = { causa: d.causa, aviso: d.aviso, salida: d.salida, pd: d.preaviso_dado, pac: d.causa === 'mutuo' ? d.pactado : null,
      np: d.causa === 'mutuo' && d.pactado ? d.nota_pactado : null, mo: d.motivo };
    let periodo: number;
    if (abierta) {
      periodo = abierta.periodo;
      await ej(`UPDATE nomina.liquidaciones SET causa = :causa, aviso = :aviso, salida = :salida, preaviso_dado = :pd, pactado = :pac, nota_pactado = :np, motivo = :mo
        WHERE id = :id`, { ...campos, id: abierta.id }, c);
      await ej(`UPDATE nomina.periodos SET quincena = :q::date, anio = :anio WHERE id = :periodo`, { q: quincenaDe(d.salida), anio: Number(d.salida.slice(0, 4)), periodo }, c);
    } else {
      periodo = (await uno<{ id: number }>(`INSERT INTO nomina.periodos (quincena, tipo, anio, etiqueta) VALUES (:q::date, 'liquidacion', :anio, :et) RETURNING id::int`,
        { q: quincenaDe(d.salida), anio: Number(d.salida.slice(0, 4)), et: e.nombre }, c))!.id;
      await ej(`INSERT INTO nomina.liquidaciones (empleado_id, periodo_id, causa, aviso, salida, preaviso_dado, pactado, nota_pactado, motivo, creado_por)
        VALUES (:e, :periodo, :causa, :aviso, :salida, :pd, :pac, :np, :mo, :uid)`, { ...campos, e: d.empleado, periodo, uid: q.uid }, c);
    }
    const a = await calcular(c, periodo, q.uid);
    return { periodo, nombre: e.nombre, neto: a.recibos[0]!.r.neto };
  });
  await registrarLog(q.uid, d.id ? 'corregir_salida' : 'registrar_salida', M,
    `${d.id ? 'Corrigió' : 'Registró'} la salida de ${r.nombre} el ${d.salida} (${NOMBRE_CAUSA[d.causa]}): ${d.motivo}. Liquidación RD$ ${r.neto.toFixed(2)}`, p, { referencia: r.periodo });
  return { id: r.periodo, mensaje: `Liquidación de ${r.nombre} calculada.` };
}

/** Recalcula una liquidación que no está aprobada (cambió un salario, un préstamo o una quincena). */
export async function recalcularLiquidacion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const id = Number(i.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Liquidación no válida.', 'id');
  const nombre = await tx(async (c) => {
    await candadoQuincenas(c);
    const per = await uno<{ estado: string; etiqueta: string }>(`SELECT estado, coalesce(etiqueta, '') AS etiqueta FROM nomina.periodos WHERE id = :id AND tipo = 'liquidacion' FOR UPDATE`, { id }, c);
    if (!per) throw new HttpError(404, 'Esa liquidación ya no existe: actualiza la lista.', 'no_encontrado');
    if (per.estado !== 'calculada') throw new HttpError(409, 'La liquidación ya está aprobada: para cambiarla, reábrela con una nota.', 'estado');
    await calcular(c, id, q.uid);
    return per.etiqueta;
  });
  await registrarLog(q.uid, 'calcular_liquidacion', M, `Recalculó la liquidación de ${nombre}`, p, { referencia: id });
  return { id, mensaje: `Liquidación de ${nombre} recalculada.` };
}

/** D9: anular antes de aprobar. El empleado vuelve a activo y se borra la salida. */
export async function anularLiquidacion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(anularLiquidacionSchema, i);
  const nombre = await tx(async (c) => {
    await candadoQuincenas(c);
    const per = await uno<{ estado: string; etiqueta: string }>(`SELECT estado, coalesce(etiqueta, '') AS etiqueta FROM nomina.periodos WHERE id = :id AND tipo = 'liquidacion' FOR UPDATE`, { id: d.id }, c);
    if (!per) throw new HttpError(404, 'Esa liquidación ya no existe: actualiza la lista.', 'no_encontrado');
    if (per.estado !== 'calculada') throw new HttpError(409, 'Solo se anula antes de aprobarla: reábrela primero con una nota.', 'estado');
    const l = await uno<{ e: number }>(`UPDATE nomina.liquidaciones SET deleted_at = now(), deleted_by = :u, nota_anular = :nota
      WHERE periodo_id = :id AND deleted_at IS NULL RETURNING empleado_id::int AS e`, { id: d.id, u: q.uid, nota: d.nota }, c);
    await ej(`DELETE FROM nomina.periodos WHERE id = :id`, { id: d.id }, c);
    if (l) await ej(`UPDATE nomina.empleados SET estado = 'activo', salida = NULL, motivo_salida = NULL, actualizado_en = now() WHERE id = :e`, { e: l.e }, c);
    return per.etiqueta;
  });
  await registrarLog(q.uid, 'anular_liquidacion', M, `Anuló la liquidación de ${nombre}: ${d.nota}`, p, { referencia: d.id });
  return { mensaje: `Liquidación anulada: ${nombre} sigue activo.` };
}

/** Anota cuándo se comunicó la terminación al Ministerio de Trabajo (CT arts. 77, 91 y 100). */
export async function comunicadaDgt(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(dgtLiquidacionSchema, i);
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha no puede ser futura.', 'fecha');
  const r = await uno<{ etiqueta: string; aviso: string }>(`UPDATE nomina.liquidaciones l SET dgt_comunicada = :f FROM nomina.periodos p
    WHERE l.periodo_id = :id AND p.id = l.periodo_id AND l.deleted_at IS NULL AND l.aviso <= :f::date RETURNING coalesce(p.etiqueta, '') AS etiqueta, l.aviso::text`, { id: d.id, f: d.fecha });
  if (!r) throw new HttpError(400, 'No se pudo anotar: revisa que la fecha no sea antes del aviso.', 'fecha');
  await registrarLog(q.uid, 'dgt_liquidacion', M, `Anotó la comunicación a Trabajo de la salida de ${r.etiqueta} el ${d.fecha}`, p, { referencia: d.id });
  return { mensaje: 'Comunicación a Trabajo anotada.' };
}

/** El desglose guardado en el último cálculo (después de aprobar no se rehace: los préstamos ya se cobraron). */
export async function detalleGuardado(periodo: number): Promise<DetalleLiquidacion | null> {
  const r = await uno<{ d: DetalleLiquidacion | null; dgt: string | null }>(`SELECT detalle AS d, dgt_comunicada::text AS dgt FROM nomina.liquidaciones
    WHERE periodo_id = :periodo AND deleted_at IS NULL`, { periodo });
  return r?.d ? { ...r.d, plazos: { ...r.d.plazos, dgtComunicada: r.dgt } } : null;
}

/** Avisos de plazo de las liquidaciones sin pagar o sin comunicar a Trabajo (lista de Quincenas). */
export async function avisosLiquidaciones(hoy: string): Promise<string[]> {
  const ls = await sel<{ etiqueta: string; causa: Parameters<typeof plazoDgt>[0]; aviso: string; salida: string; estado: string; dgt: string | null; plazo: number }>(`SELECT
      coalesce(p.etiqueta, '') AS etiqueta, l.causa, l.aviso::text, l.salida::text, p.estado, l.dgt_comunicada::text AS dgt,
      coalesce((SELECT valor FROM nomina.parametros WHERE clave = 'liquidacion_plazo_dias' AND vigente_desde <= l.salida ORDER BY vigente_desde DESC LIMIT 1), 10)::int AS plazo
    FROM nomina.liquidaciones l JOIN nomina.periodos p ON p.id = l.periodo_id WHERE l.deleted_at IS NULL AND (p.estado <> 'pagada' OR l.dgt_comunicada IS NULL)`);
  const out: string[] = [];
  for (const l of ls) {
    const vence = sumarDiasF(l.salida, l.plazo), dgt = plazoDgt(l.causa, l.aviso);
    if (l.estado !== 'pagada' && hoy >= sumarDiasF(vence, -3))
      out.push(hoy > vence ? `Venció el plazo para pagar la liquidación de ${l.etiqueta} (${vence})${l.causa === 'desahucio' || l.causa === 'dimision' ? ': cada día de atraso suma un día de salario (CT art. 86)' : ''}.`
        : `La liquidación de ${l.etiqueta} se paga a más tardar el ${vence}.`);
    if (dgt && !l.dgt) out.push(`${hoy > dgt ? 'Venció el plazo para comunicar' : 'Comunica'} a Trabajo la salida de ${l.etiqueta} (a más tardar el ${dgt}).`);
  }
  return out;
}
