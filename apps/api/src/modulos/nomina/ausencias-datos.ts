import {
  diasAusencia, feriadosOficialesRD, finQuincena, paramsVacaciones, rangoSubsidio, saldoVacaciones, sumarQuincenas,
  type AusenciaCalculo, type CalendarioLaboral, type ParamsVacaciones, type SaldoVacaciones,
} from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { parametros } from './leer';

/**
 * Lo que nom-8v necesita de la base: el calendario laboral del centro (D3), los parámetros de vacaciones vigentes (D1),
 * el saldo de un empleado (D2) y las ausencias aprobadas que tocan una quincena (D4–D6). Solo lee.
 */
const dma = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
export const rangoTxt = (d: string, h: string) => (d === h ? dma(d) : `${dma(d)} al ${dma(h)}`);

/** Feriados de la Agenda (los de todo el día) + los oficiales que el centro no apagó; el sábado si el centro abre. */
export async function calendario(desde: string, hasta: string, c?: Cliente): Promise<CalendarioLaboral> {
  const [fer, sab] = await Promise.all([
    sel<{ fecha: string; activo: boolean; medio: boolean }>(`SELECT fecha::text AS fecha, coalesce(activo, true) AS activo, hora_cierre IS NOT NULL AS medio
      FROM sistema.dias_festivos WHERE deleted_at IS NULL AND fecha BETWEEN :d::date AND :h::date`, { d: desde, h: hasta }, c),
    uno<{ activo: boolean }>(`SELECT coalesce(activo, false) AS activo FROM sistema.horarios_atencion WHERE dia_semana = 6 AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, {}, c),
  ]);
  const apagados = new Set(fer.filter((f) => !f.activo).map((f) => f.fecha));
  const set = new Set(fer.filter((f) => f.activo && !f.medio).map((f) => f.fecha));
  for (let y = Number(desde.slice(0, 4)); y <= Number(hasta.slice(0, 4)); y++)
    for (const f of feriadosOficialesRD(y)) if (f.fecha >= desde && f.fecha <= hasta && !apagados.has(f.fecha)) set.add(f.fecha);
  return { feriados: [...set], sabado: sab?.activo ?? true };
}

export async function paramsVac(fecha: string): Promise<ParamsVacaciones> {
  return paramsVacaciones((await parametros(fecha)).parametros, fecha);
}

/** Saldo de vacaciones a una fecha con lo aprobado (y lo pendiente, que se avisa aparte). `sin` deja fuera una ausencia. */
export async function saldoEmpleado(empleado: number, fecha: string, sin = 0, c?: Cliente): Promise<SaldoVacaciones & { pendientes: number; ingreso: string }> {
  const e = await uno<{ ingreso: string; tomados: number; pendientes: number }>(`SELECT to_char(e.ingreso, 'YYYY-MM-DD') AS ingreso,
      coalesce((SELECT sum(a.dias) FROM nomina.ausencias a WHERE a.empleado_id = e.id AND a.tipo = 'vacaciones' AND a.estado = 'aprobada'
        AND a.deleted_at IS NULL AND a.id <> :sin), 0)::float AS tomados,
      coalesce((SELECT sum(a.dias) FROM nomina.ausencias a WHERE a.empleado_id = e.id AND a.tipo = 'vacaciones' AND a.estado = 'pendiente'
        AND a.deleted_at IS NULL AND a.id <> :sin), 0)::float AS pendientes
    FROM nomina.empleados e WHERE e.id = :id AND e.deleted_at IS NULL`, { id: empleado, sin }, c);
  if (!e) return { periodos: [], disponible: 0, avisos: [], pendientes: 0, ingreso: fecha };
  return { ...saldoVacaciones(e.ingreso, fecha, e.tomados, await paramsVac(fecha)), pendientes: e.pendientes, ingreso: e.ingreso };
}

interface Apr { id: number; empleado_id: number; tipo: string; desde: string; hasta: string; horas: string | null; dias_pago: string; con_goce: boolean; quincena_pago: string | null }

/** Por empleado: lo que la quincena paga o resta por ausencias aprobadas (D4 pago, descanso ya pagado, D6 sin goce, D5 SFS). */
export async function ausenciasQuincena(q: string, c?: Cliente): Promise<Map<number, AusenciaCalculo[]>> {
  const fin = finQuincena(q);
  const filas = await sel<Apr>(`SELECT id::int, empleado_id::int, tipo, desde::text AS desde, hasta::text AS hasta, horas::text, dias_pago::text,
      con_goce, quincena_pago::text AS quincena_pago
    FROM nomina.ausencias WHERE deleted_at IS NULL AND estado = 'aprobada'
      AND ((tipo = 'vacaciones' AND (quincena_pago = :q::date OR (desde <= :fin::date AND hasta >= :q::date)))
        OR (tipo = 'permiso' AND NOT con_goce AND desde <= :fin::date AND hasta >= :q::date)
        OR (tipo IN ('enfermedad', 'maternidad') AND NOT con_goce AND desde <= :fin::date AND hasta >= :q::date))
    ORDER BY desde, id`, { q, fin }, c);
  const m = new Map<number, AusenciaCalculo[]>();
  if (!filas.length) return m;
  const cal = await calendario(q, fin, c);
  const dentro = (d: string, h: string) => diasAusencia(d > q ? d : q, h < fin ? h : fin, cal);
  const add = (e: number, a: AusenciaCalculo) => { if (a.dias > 0 || a.horas) m.set(e, [...(m.get(e) ?? []), a]); };
  for (const a of filas) {
    const rango = rangoTxt(a.desde, a.hasta);
    if (a.tipo === 'vacaciones') {
      if (a.quincena_pago === q) add(a.empleado_id, { id: a.id, modo: 'vac_pago', dias: Number(a.dias_pago), horas: null, rango });
      if (a.desde <= fin && a.hasta >= q) add(a.empleado_id, { id: a.id, modo: 'vac_descanso', dias: dentro(a.desde, a.hasta), horas: null, rango });
    } else if (a.tipo === 'permiso') {
      add(a.empleado_id, { id: a.id, modo: 'sin_goce', dias: a.horas ? 0 : dentro(a.desde, a.hasta), horas: a.horas ? Number(a.horas) : null, rango });
    } else {
      const r = rangoSubsidio(a.tipo as 'enfermedad', a.desde, a.hasta);
      if (r && r[0] <= fin && r[1] >= q) add(a.empleado_id, { id: a.id, modo: 'subsidio', dias: dentro(r[0], r[1]), horas: null, rango: rangoTxt(r[0], r[1]) });
    }
  }
  return m;
}

/** Pendientes que tocan la quincena (o vacaciones que se pagarían en ella): no entran hasta que se aprueben. */
export async function ausenciasPendientes(q: string, c?: Cliente): Promise<number> {
  const r = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.ausencias WHERE deleted_at IS NULL AND estado = 'pendiente'
    AND hasta >= :q::date AND desde <= CASE WHEN tipo = 'vacaciones' THEN :fin2::date ELSE :fin::date END`,
  { q, fin: finQuincena(q), fin2: finQuincena(sumarQuincenas(q, 1)) }, c);
  return r?.n ?? 0;
}
