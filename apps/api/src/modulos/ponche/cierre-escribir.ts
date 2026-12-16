import { cerrarAsistenciaSchema, nombreQuincena, propuestas, valorHora, type Propuesta } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { validar, type Quien } from '../nomina/comun';
import { candadoQuincenas } from '../nomina/quincenas-escribir';
import { exigirPonche } from './comun';
import { asistencia, cierreDe, rangoCierre, type Persona } from './cierre-datos';
import { filaDe, frenosCierre, quincenaAprobada } from './cierre';

/**
 * Cerrar la asistencia (pon-4a, A9). Crea, PENDIENTES de aprobación en Nómina:
 * - novedades de horas extra 35/100, recargo nocturno y feriado o descanso trabajado (A5–A7);
 * - por cada falta, un permiso sin goce de 8 h (un día de salario: diario ÷ 8 × 8) (A3);
 * - por cada tardanza, un permiso sin goce por sus minutos, solo si «Descontar tardanzas» está encendido (A2).
 * Las faltas y tardanzas van como ausencias para que bajen el salario (TSS e ISR), igual que un permiso sin goce.
 */
const M = 'nomina';
const dm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const r2 = (n: number) => Math.round(n * 100) / 100;
const NOMBRE: Record<Propuesta['clave'], string> = {
  horas_extra_35: 'horas extra al 35 %', horas_extra_100: 'horas extra al 100 %', recargo_nocturno: 'horas nocturnas', feriado_trabajado: 'horas en feriado o descanso',
};

/** Lo que ya quedó de cierres reabiertos de la misma quincena (aprobado o rechazado): no se propone dos veces. */
async function yaPropuesto(q: string, c: Cliente) {
  const [nov, aus] = await Promise.all([
    sel<{ empleado_id: number; clave: string; cantidad: string }>(`SELECT n.empleado_id::int, k.clave, sum(n.cantidad)::text AS cantidad
      FROM nomina.novedades n JOIN nomina.conceptos k ON k.id = n.concepto_id JOIN nomina.asistencia_cierres a ON a.id = n.cierre_asistencia_id
      WHERE a.quincena = :q::date AND a.estado = 'reabierta' AND n.deleted_at IS NULL GROUP BY n.empleado_id, k.clave`, { q }, c),
    sel<{ empleado_id: number; fecha: string }>(`SELECT x.empleado_id::int, x.desde::text AS fecha FROM nomina.ausencias x
      JOIN nomina.asistencia_cierres a ON a.id = x.cierre_asistencia_id WHERE a.quincena = :q::date AND a.estado = 'reabierta' AND x.deleted_at IS NULL`, { q }, c),
  ]);
  return {
    horas: (e: number, k: string) => Number(nov.find((x) => x.empleado_id === e && x.clave === k)?.cantidad ?? 0),
    dia: (e: number, f: string) => aus.some((x) => x.empleado_id === e && x.fecha === f),
  };
}

async function proponer(c: Cliente, p: Persona, ctx: { q: string; id: number; uid: number; descontar: boolean; conceptos: Map<string, number>; previo: Awaited<ReturnType<typeof yaPropuesto>>; g: Parameters<typeof propuestas>[2]; rango: string }) {
  let novedades = 0, ausencias = 0;
  const hora = valorHora(p.salario!);
  for (const x of propuestas(p.r, hora, ctx.g)) {
    const cantidad = r2(x.cantidad - ctx.previo.horas(p.empleado_id, x.clave));
    if (cantidad <= 0) continue;
    await ej(`INSERT INTO nomina.novedades (empleado_id, concepto_id, repeticion, desde, cantidad, tarifa, monto, motivo, registrado_por, cierre_asistencia_id)
      VALUES (:e, :k, 'unica', :q::date, :ca, :ta, :m, :mo, :u, :ci)`, {
      e: p.empleado_id, k: ctx.conceptos.get(x.clave)!, q: ctx.q, ca: cantidad, ta: x.tarifa, m: r2(cantidad * x.tarifa),
      mo: `Ponche ${ctx.rango}: ${cantidad.toFixed(2)} ${NOMBRE[x.clave]}.`, u: ctx.uid, ci: ctx.id }, c);
    novedades++;
  }
  const ausencia = async (fecha: string, h: number, motivo: string) => {
    if (ctx.previo.dia(p.empleado_id, fecha)) return;
    await ej(`INSERT INTO nomina.ausencias (empleado_id, tipo, desde, hasta, horas, dias, con_goce, motivo, registrado_por, cierre_asistencia_id)
      VALUES (:e, 'permiso', :f::date, :f::date, :h, 0, false, :m, :u, :ci)`, { e: p.empleado_id, f: fecha, h, m: motivo, u: ctx.uid, ci: ctx.id }, c);
    ausencias++;
  };
  for (const f of p.r.faltas) await ausencia(f, 8, `Falta del ${dm(f)} según el ponche: no marcó ese día de turno. Se descuenta un día de salario.`);
  if (ctx.descontar)
    for (const d of p.r.dias.filter((x) => x.tarde_min > 0))
      await ausencia(d.fecha, Math.max(0.01, r2(d.tarde_min / 60)), `Tardanza del ${dm(d.fecha)} según el ponche: ${d.tarde_min} min pasada la tolerancia.`);
  return { novedades, ausencias };
}

export async function cerrarAsistencia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirPonche(q);
  const d = validar(cerrarAsistenciaSchema, i);
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    if (await cierreDe(d.quincena, c)) throw new HttpError(409, 'La asistencia de esta quincena ya está cerrada.', 'cerrada');
    if (await quincenaAprobada(d.quincena, c)) throw new HttpError(409, `La ${nombreQuincena(d.quincena)} ya está aprobada en Nómina.`, 'aprobada');
    const rango = await rangoCierre(d.quincena, c);
    if (d.hasta < rango.desde || d.hasta > rango.hasta) throw new HttpError(400, `El corte va del ${dm(rango.desde)} al ${dm(rango.hasta)}.`, 'hasta');
    const { personas, config } = await asistencia(rango.desde, d.hasta, c);
    const fr = frenosCierre(personas);
    if (fr.length) throw new HttpError(409, `No se puede cerrar todavía: ${fr.slice(0, 3).join(' ')}${fr.length > 3 ? ` Y ${fr.length - 3} más.` : ''}`, 'frenos');
    const filas = personas.map((x) => filaDe(x, config));
    const ci = await uno<{ id: number }>(`INSERT INTO nomina.asistencia_cierres (quincena, desde, hasta, resumen, cerrado_por)
      VALUES (:q::date, :d::date, :h::date, :r::jsonb, :u) RETURNING id::int`, { q: d.quincena, d: rango.desde, h: d.hasta, r: JSON.stringify(filas), u: q.uid }, c);
    const conceptos = new Map((await sel<{ clave: string; id: number }>(`SELECT clave, id::int FROM nomina.conceptos
      WHERE clave IN ('horas_extra_35', 'horas_extra_100', 'recargo_nocturno', 'feriado_trabajado') AND deleted_at IS NULL`, {}, c)).map((x) => [x.clave, x.id]));
    const previo = await yaPropuesto(d.quincena, c);
    const ctx = { q: d.quincena, id: ci!.id, uid: q.uid, descontar: config.descontar_tardanzas, conceptos, previo, g: config, rango: `del ${dm(rango.desde)} al ${dm(d.hasta)}` };
    let novedades = 0, ausencias = 0;
    for (const x of personas.filter((y) => y.salario != null)) {
      const n = await proponer(c, x, ctx);
      novedades += n.novedades; ausencias += n.ausencias;
    }
    return { id: ci!.id, personas: personas.length, novedades, ausencias };
  });
  await registrarLog(q.uid, 'cerrar_asistencia', M, `Cerró la asistencia de la ${nombreQuincena(d.quincena)} hasta el ${dm(d.hasta)}: ${r.personas} personas, ${r.novedades} novedades y ${r.ausencias} ausencias por aprobar`, p, { referencia: r.id });
  return { id: r.id, mensaje: `Asistencia cerrada: ${r.novedades} ${r.novedades === 1 ? 'novedad' : 'novedades'} y ${r.ausencias} ${r.ausencias === 1 ? 'ausencia' : 'ausencias'} quedan por aprobar en Nómina.` };
}
