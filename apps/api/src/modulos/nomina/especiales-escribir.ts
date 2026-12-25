import { ajusteRegaliaSchema, calcularEspecialSchema, nombrePeriodo, quincenaDe, quitarAjusteRegaliaSchema, titulo, type FilaRegalia } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirEditar, hoyRD, validar, type Quien } from './comun';
import { armarRegalia, utilidadContable } from './especiales-datos';
import { armar, candadoQuincenas, guardar, leerPeriodo } from './quincenas-escribir';

/**
 * Corridas especiales (nom-7, D2, D5, D8 de docs/propuesta-nom-regalia.md, Carlos 15-dic-2026): regalía pascual y
 * bonificación. Calcular las crea o rehace mientras no estén aprobadas; aprobar, reabrir y pagar son los de la quincena.
 */
const M = 'nomina';

export async function calcularEspecial(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(calcularEspecialSchema, i);
  const hoy = hoyRD(), actual = Number(hoy.slice(0, 4));
  if (d.tipo === 'regalia' && (d.anio > actual || d.anio < actual - 1)) throw new HttpError(400, 'La regalía se calcula para este año (o el anterior, si quedó pendiente).', 'anio');
  if (d.tipo === 'bonificacion' && (d.anio > actual || d.anio < actual - 2)) throw new HttpError(400, 'La bonificación es de un año fiscal cerrado o del actual.', 'anio');
  // D5: la utilidad sale de Contabilidad; si se escribe otra, lleva nota (la cifra final la da el contador)
  let utilidad: number | null = null, fuente: 'contabilidad' | 'manual' | null = null;
  if (d.tipo === 'bonificacion') {
    const contable = await utilidadContable(d.anio);
    if (d.utilidad === null && contable === null) throw new HttpError(400, `Contabilidad no tiene asientos de ${d.anio}: escribe la utilidad del año con una nota.`, 'utilidad');
    utilidad = d.utilidad ?? contable!;
    fuente = d.utilidad === null || (contable !== null && Math.abs(d.utilidad - contable) < 0.005) ? 'contabilidad' : 'manual';
    if (fuente === 'manual' && d.nota.length < 10) throw new HttpError(400, 'La utilidad es distinta a la de Contabilidad: explica de dónde sale (mínimo 10 letras).', 'nota');
    if (utilidad <= 0) throw new HttpError(409, `No hay utilidad en ${d.anio}: no se reparte bonificación.`, 'utilidad');
  }
  // La regalía va en diciembre; la bonificación, en la quincena en que se paga (su ISR entra en el IR-3 de ese mes)
  const quincena = d.tipo === 'regalia' ? `${d.anio}-12-01` : quincenaDe(hoy);
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    await ej(`INSERT INTO nomina.periodos (quincena, tipo, anio) VALUES (:quincena::date, :tipo, :anio)
      ON CONFLICT (tipo, anio) WHERE tipo IN ('regalia', 'bonificacion') DO NOTHING`, { quincena, tipo: d.tipo, anio: d.anio }, c);
    const id = (await uno<{ id: number }>(`SELECT id::int FROM nomina.periodos WHERE tipo = :tipo AND anio = :anio`, { tipo: d.tipo, anio: d.anio }, c))!.id;
    const per = await leerPeriodo(c, id);
    if (per.estado !== 'calculada') throw new HttpError(409, `La ${nom(d.tipo, d.anio)} ya está aprobada: para cambiarla, reábrela con una nota.`, 'estado');
    if (d.tipo === 'bonificacion') {
      await ej(`UPDATE nomina.periodos SET quincena = :quincena::date, utilidad = :utilidad, utilidad_fuente = :fuente, nota_utilidad = nullif(:nota, '')
        WHERE id = :id`, { id, quincena, utilidad, fuente, nota: fuente === 'manual' ? d.nota : '' }, c);
      Object.assign(per, { quincena, utilidad, fuente, nota_utilidad: d.nota });
    }
    const a = await armar(per, c);
    if (!a.recibos.length) throw new HttpError(409, 'No hay empleados con monto a pagar en este pago.', 'empleados');
    await guardar(c, id, a);
    await ej(`UPDATE nomina.periodos SET calculado_por = :u, calculado_en = now() WHERE id = :id`, { u: q.uid, id }, c);
    return { id, n: a.recibos.length };
  });
  const extra = d.tipo === 'bonificacion' ? `. Utilidad RD$ ${utilidad!.toFixed(2)} (${fuente === 'manual' ? `a mano: ${d.nota}` : 'de Contabilidad'})` : '';
  await registrarLog(q.uid, `calcular_${d.tipo}`, M, `Calculó la ${nom(d.tipo, d.anio)} (${r.n} empleados)${extra}`, p, { referencia: r.id });
  return { id: r.id, mensaje: `${titulo(nom(d.tipo, d.anio))} calculada: ${r.n} recibos.` };
}
const nom = (tipo: 'regalia' | 'bonificacion', anio: number) => nombrePeriodo(tipo, `${anio}-12-01`, anio);

/** La regalía del año no debe estar aprobada para cambiar una base: después, solo reabriéndola. */
async function regaliaAbierta(anio: number) {
  const r = await uno<{ estado: string }>(`SELECT estado FROM nomina.periodos WHERE tipo = 'regalia' AND anio = :anio`, { anio });
  if (r && r.estado !== 'calculada') throw new HttpError(409, `La regalía ${anio} ya está aprobada: reábrela para corregir la base.`, 'estado');
}

/** D1: corrige a mano la base del año de un empleado (los meses de antes de Ecognia), con su nota. */
export async function ajustarBaseRegalia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(ajusteRegaliaSchema, i);
  await regaliaAbierta(d.anio);
  const emp = await uno<{ nombre: string }>(`SELECT nombres || ' ' || apellidos AS nombre FROM nomina.empleados WHERE id = :id AND deleted_at IS NULL`, { id: d.empleado });
  if (!emp) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'empleado');
  await tx(async (c) => {
    await ej(`UPDATE nomina.ajustes_regalia SET deleted_at = now(), deleted_by = :u WHERE anio = :anio AND empleado_id = :e AND deleted_at IS NULL`,
      { u: q.uid, anio: d.anio, e: d.empleado }, c);
    await ej(`INSERT INTO nomina.ajustes_regalia (anio, empleado_id, base, nota, creado_por) VALUES (:anio, :e, :base, :nota, :u)`,
      { anio: d.anio, e: d.empleado, base: d.base, nota: d.nota, u: q.uid }, c);
  });
  await registrarLog(q.uid, 'ajustar_base_regalia', M, `Corrigió la base de la regalía ${d.anio} de ${emp.nombre}: RD$ ${d.base.toFixed(2)}. Nota: ${d.nota}`, p, { referencia: d.empleado });
  return { mensaje: `Base corregida. Recalcula la regalía ${d.anio} para que entre.` };
}

export async function quitarAjusteRegalia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const d = validar(quitarAjusteRegaliaSchema, i);
  await regaliaAbierta(d.anio);
  const n = await ej(`UPDATE nomina.ajustes_regalia SET deleted_at = now(), deleted_by = :u WHERE anio = :anio AND empleado_id = :e AND deleted_at IS NULL`,
    { u: q.uid, anio: d.anio, e: d.empleado });
  if (!n) throw new HttpError(404, 'Ese empleado no tiene la base corregida.', 'no_encontrado');
  await registrarLog(q.uid, 'quitar_base_regalia', M, `Volvió a la base calculada de la regalía ${d.anio} del empleado #${d.empleado}`, p, { referencia: d.empleado });
  return { mensaje: `Vuelve a la base calculada. Recalcula la regalía ${d.anio}.` };
}

/** Ficha › Salario: la regalía estimada del año en curso (D1), sin guardar nada. */
export async function regaliaEstimada(empleado: number): Promise<FilaRegalia | null> {
  const anio = Number(hoyRD().slice(0, 4));
  const a = await armarRegalia(anio, undefined, empleado);
  return a.detalle.regalia?.[0] ?? null;
}
