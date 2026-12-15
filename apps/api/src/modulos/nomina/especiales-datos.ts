import { createHash } from 'node:crypto';
import {
  calcularRegalia, escalaVigente, pesosRD, isrBonificacion, mesesRegalia, parametroVigente, reciboBonificacion, reciboRegalia,
  repartirBonificacion, type AvisoRecibo, type DetalleEspecial, type FilaBonificacion, type FilaRegalia, type TipoEspecial,
} from '@ecovita/shared';
import { sel, type Cliente } from '@/lib/pg';
import { res } from '../contabilidad/reportes';
import { parametros } from './leer';
import type { QuincenaArmada, ReciboArmado } from './quincenas-datos';

/**
 * Datos de las corridas especiales (nom-7, docs/propuesta-nom-regalia.md, Carlos 15-dic-2026): junta lo del año y corre
 * el motor de shared. No escribe: calcular y aprobar lo usan igual, y aprobar compara la firma.
 */
export interface PeriodoEspecial { tipo: TipoEspecial; anio: number; quincena: string; utilidad: number | null; fuente: 'contabilidad' | 'manual' | null; nota: string | null }
export type EspecialArmada = QuincenaArmada & { detalle: DetalleEspecial };

const n = (v: string | null | undefined) => Number(v ?? 0);
const firma = (recibos: ReciboArmado[], avisos: AvisoRecibo[]) => createHash('sha256')
  .update(JSON.stringify([recibos.map((x) => [x.empleadoId, x.r.neto, x.r.lineas.map((l) => [l.clave, l.monto])]), avisos.map((a) => a.clave)])).digest('hex');

interface Emp { id: number; nombre: string; ingreso: string; salida: string | null; usuario_id: number | null }
/** Empleados de nómina (sin honorarios) que trabajaron algún día del año. */
const empleadosAnio = (anio: number, c?: Cliente) => sel<Emp>(`SELECT e.id::int, e.nombres || ' ' || e.apellidos AS nombre,
    to_char(e.ingreso, 'YYYY-MM-DD') AS ingreso, to_char(e.salida, 'YYYY-MM-DD') AS salida, e.usuario_id::int
  FROM nomina.empleados e WHERE e.deleted_at IS NULL AND e.tipo <> 'honorarios' AND e.ingreso <= make_date(:anio, 12, 31)
    AND (e.salida IS NULL OR e.salida >= make_date(:anio, 1, 1)) ORDER BY e.apellidos, e.nombres`, { anio }, c);

const salarios = (c?: Cliente) => sel<{ empleado_id: number; desde: string; monto: string }>(`SELECT empleado_id::int,
  to_char(vigente_desde, 'YYYY-MM-DD') AS desde, monto::text FROM nomina.salarios WHERE deleted_at IS NULL`, {}, c);

/** D4: quien salió en el año (o antes de pagar) cobra en la liquidación (nom-8). */
const separar = (emps: Emp[], anio: number) => ({
  dentro: emps.filter((e) => !e.salida || e.salida > `${anio}-12-31`),
  fuera: emps.filter((e) => e.salida && e.salida <= `${anio}-12-31`).map((e) => ({ nombre: e.nombre, salida: e.salida! })),
});

async function params(fecha: string) {
  const { parametros: lista, isr, categoria } = await parametros(fecha);
  const v = (k: string) => parametroVigente(lista, k, fecha)?.valor ?? null;
  return { v, isr, minimo: categoria ? v(`salario_minimo_${categoria.categoria}`) : null };
}

/** Lo devengado por empleado en cada quincena aprobada del año: salario, ausencias pagadas y conceptos «entra en regalía». */
const devengado = (anio: number, c?: Cliente) => sel<{ empleado_id: number; q: string; monto: string }>(`SELECT r.empleado_id::int,
    to_char(p.quincena, 'YYYY-MM-DD') AS q, sum(CASE WHEN l.tipo = 'ingreso' THEN l.monto ELSE -l.monto END)::text AS monto
  FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.recibo_lineas l ON l.recibo_id = r.id
  LEFT JOIN nomina.novedades nv ON l.origen_tipo = 'novedad' AND nv.id = l.origen_id LEFT JOIN nomina.conceptos k ON k.id = nv.concepto_id
  WHERE p.tipo = 'quincena' AND p.estado <> 'calculada' AND extract(year FROM p.quincena) = :anio
    AND (l.clave = 'salario' OR l.origen_tipo = 'ausencia' OR coalesce(k.regalia, false))
  GROUP BY r.empleado_id, p.quincena`, { anio }, c);

const ajustes = (anio: number, c?: Cliente) => sel<{ empleado_id: number; base: string; nota: string; por: string; en: string }>(`SELECT a.empleado_id::int,
    a.base::text, a.nota, coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = a.creado_por), '') AS por,
    to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS en
  FROM nomina.ajustes_regalia a WHERE a.anio = :anio AND a.deleted_at IS NULL`, { anio }, c);

/** Regalía del año para todos (o para un empleado: la estimada de la ficha). */
export async function armarRegalia(anio: number, c?: Cliente, soloEmpleado?: number): Promise<EspecialArmada> {
  const [emps, sal, dev, aj, p] = await Promise.all([empleadosAnio(anio, c), salarios(c), devengado(anio, c), ajustes(anio, c), params(`${anio}-12-01`)]);
  const { dentro, fuera } = separar(emps.filter((e) => !soloEmpleado || e.id === soloEmpleado), anio);
  const topeMin = p.v('regalia_tope_minimos') ?? 5, divisor = p.v('salario_diario_divisor') ?? 23.83;
  const avisos: AvisoRecibo[] = [];
  if (p.minimo === null) avisos.push({ clave: 'sin_minimo', texto: 'Falta el salario mínimo de la categoría de la empresa: la regalía sale sin el tope de ley.', bloquea: false });
  if (fuera.length) avisos.push({ clave: 'liquidacion', texto: `Salieron en el año (se paga en la liquidación): ${fuera.map((f) => f.nombre).join(', ')}.`, bloquea: false });
  const filas: FilaRegalia[] = [], recibos: ReciboArmado[] = [];
  for (const e of dentro) {
    const hist = sal.filter((s) => s.empleado_id === e.id).map((s) => ({ desde: s.desde, monto: n(s.monto) }));
    if (!hist.length) continue;
    const mapa = new Map(dev.filter((d) => d.empleado_id === e.id).map((d) => [d.q, n(d.monto)]));
    const a = aj.find((x) => x.empleado_id === e.id);
    const calc = calcularRegalia(mesesRegalia({ anio, ingreso: e.ingreso, salida: e.salida, salarios: hist, devengado: mapa, divisor }), a ? n(a.base) : null, p.minimo, topeMin);
    filas.push({ ...calc, empleadoId: e.id, nombre: e.nombre, ajuste: a ? { base: n(a.base), nota: a.nota, por: a.por, en: a.en } : null });
    if (calc.monto > 0) recibos.push({ empleadoId: e.id, nombre: e.nombre, salario: hist.at(-1)!.monto, usuarioId: e.usuario_id, r: reciboRegalia(calc, topeMin) });
  }
  const est = filas.filter((f) => !f.ajustada && f.meses.some((m) => m.fuente === 'estimado' || m.fuente === 'mixto'));
  if (est.length) avisos.push({ clave: 'estimada', texto: `Hay meses estimados con el salario (no están en Ecognia) en ${est.length} empleado(s): revísalos y corrige la base si hace falta.`, bloquea: false });
  return { recibos, avisos, firma: firma(recibos, avisos), detalle: { tipo: 'regalia', anio, regalia: filas, bonificacion: null, fuera } };
}

/** Utilidad neta del año fiscal según Contabilidad (D5); null si no hay asientos. */
export async function utilidadContable(anio: number): Promise<number | null> {
  const r = await res(`${anio}-01-01`, `${anio}-12-31`);
  return r.ingresos || r.costos || r.gastos ? r.utilidad_neta : null;
}

/** Bonificación del año fiscal con la utilidad guardada en la corrida. */
export async function armarBonificacion(per: PeriodoEspecial, c?: Cliente): Promise<EspecialArmada> {
  const anio = per.anio;
  const [emps, sal, p, contable] = await Promise.all([empleadosAnio(anio, c), salarios(c), params(per.quincena), utilidadContable(anio)]);
  const { dentro, fuera } = separar(emps, anio);
  const v = (k: string, d: number) => p.v(k) ?? d;
  const conSalario = dentro.map((e) => {
    const s = sal.filter((x) => x.empleado_id === e.id && x.desde <= `${anio}-12-31`).sort((a, b) => (a.desde < b.desde ? 1 : -1))[0];
    return { empleadoId: e.id, nombre: e.nombre, salario: n(s?.monto), ingreso: e.ingreso, salida: e.salida, usuarioId: e.usuario_id };
  });
  const utilidad = per.utilidad ?? 0, pct = v('bonificacion_pct', 10);
  const rep = repartirBonificacion(anio, utilidad, conSalario, { pct, diasMenos3: v('bonificacion_dias_menos_3', 45), dias3Mas: v('bonificacion_dias_3_mas', 60), divisor: v('salario_diario_divisor', 23.83) });
  const escala = escalaVigente(p.isr, per.quincena), tssPct = v('afp_empleado', 0) + v('sfs_empleado', 0), infPct = v('infotep_empleado_bonificacion', 0.5);
  const avisos: AvisoRecibo[] = [];
  if (utilidad <= 0) avisos.push({ clave: 'sin_utilidad', texto: 'No hay utilidad en el año: no se reparte bonificación.', bloquea: true });
  if (fuera.length) avisos.push({ clave: 'liquidacion', texto: `Salieron en el año (se paga aparte, en la liquidación): ${fuera.map((f) => f.nombre).join(', ')}.`, bloquea: false });
  if (rep.sobrante > 0.004) avisos.push({ clave: 'sobrante', texto: `Por los topes de ley quedan sin repartir ${pesosRD(rep.sobrante)} del ${pct} % (no se redistribuye).`, bloquea: false });
  const recibos: ReciboArmado[] = [], filas: FilaBonificacion[] = [];
  for (const f of rep.filas) {
    const isr = isrBonificacion(f.monto, f.salario, tssPct, escala), r = reciboBonificacion(f, isr, infPct);
    filas.push({ ...f, isr, infotep: Math.round((r.descuentos - isr) * 100) / 100 });
    if (f.monto > 0) recibos.push({ empleadoId: f.empleadoId, nombre: f.nombre, salario: f.salario, usuarioId: conSalario.find((x) => x.empleadoId === f.empleadoId)!.usuarioId, r });
  }
  return {
    recibos, avisos, firma: firma(recibos, avisos),
    detalle: { tipo: 'bonificacion', anio, regalia: null, fuera, bonificacion: {
      utilidad, fuente: per.fuente ?? 'contabilidad', nota: per.nota, utilidadContable: contable, pct, fondo: rep.fondo,
      repartido: rep.repartido, sobrante: rep.sobrante, filas } },
  };
}

export const armarEspecial = (per: PeriodoEspecial, c?: Cliente) => (per.tipo === 'regalia' ? armarRegalia(per.anio, c) : armarBonificacion(per, c));
