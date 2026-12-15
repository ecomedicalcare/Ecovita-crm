import {
  AGRUPAR_PERSONAL, DIAS_AVISO_VENCE, agruparCosto, mesesRegalia, provisionEmpleado, reporteNomSchema, salarioEn, saldoVacaciones, sumarDiasF, totalProvisiones,
  type FilaVacaciones, type FilaVencimiento, type FiltroReporteNom, type ReciboCosto, type ReporteNomina,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel } from '@/lib/pg';
import { paramsVac } from './ausencias-datos';
import { hoyRD, puede, validar, type Quien } from './comun';
import { params, salarios } from './especiales-datos';

/**
 * Reportes de Nómina (nom-9, docs/propuesta-nom-reportes.md, aprobada por Carlos el 15-dic-2026).
 * - D2: el costo sale solo de los recibos de corridas aprobadas o pagadas, por el mes de cada corrida.
 * - D5: quien solo ve Nómina recibe los totales por grupo; lo de cada persona, solo quien calcula o aprueba.
 */
export const veDetalle = (q: Quien) => puede(q, 'puede_calcular_nomina') || puede(q, 'puede_aprobar_nomina');
const siguienteMes = (m: string) => { const [y, k] = [Number(m.slice(0, 4)), Number(m.slice(5))]; return k === 12 ? `${y + 1}-01` : `${y}-${String(k + 1).padStart(2, '0')}`; };
export const finMes = (m: string) => sumarDiasF(`${siguienteMes(m)}-01`, -1);
const n = (v: string | number | null | undefined) => Number(v) || 0;

export function filtroDe(s: URLSearchParams): FiltroReporteNom {
  const hoy = hoyRD();
  return validar(reporteNomSchema, { tipo: s.get('tipo') || undefined, desde: s.get('desde') || `${hoy.slice(0, 4)}-01`, hasta: s.get('hasta') || hoy.slice(0, 7),
    por: s.get('por') || undefined });
}

async function costo(f: FiltroReporteNom) {
  const filas = await sel<Record<string, string | null>>(`SELECT r.empleado_id::int AS id, e.nombres || ' ' || e.apellidos AS nombre, d.nombre AS dep,
      cc.nombre AS cc, (e.medico_id IS NOT NULL)::text AS medico, to_char(p.quincena, 'YYYY-MM') AS mes, r.bruto::text,
      r.afp_empleador::text AS afp, r.sfs_empleador::text AS sfs, r.srl::text, r.infotep::text,
      coalesce(sum(l.monto) FILTER (WHERE l.clave = 'salario'), 0)::text AS salario,
      CASE WHEN p.tipo IN ('regalia', 'bonificacion') THEN r.bruto ELSE coalesce(sum(l.monto) FILTER (WHERE l.clave = 'regalia'), 0) END::text AS especiales,
      coalesce(sum(l.monto) FILTER (WHERE l.clave IN ('preaviso', 'cesantia', 'pactado')), 0)::text AS prestaciones
    FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.empleados e ON e.id = r.empleado_id
    LEFT JOIN nomina.departamentos d ON d.id = e.departamento_id LEFT JOIN nomina.centros_costo cc ON cc.id = e.centro_costo_id
    LEFT JOIN nomina.recibo_lineas l ON l.recibo_id = r.id AND l.tipo = 'ingreso'
    WHERE p.estado <> 'calculada' AND p.quincena >= :d::date AND p.quincena <= :h::date
    GROUP BY r.id, e.id, d.nombre, cc.nombre, p.quincena, p.tipo`, { d: `${f.desde}-01`, h: finMes(f.hasta) });
  const recibos: ReciboCosto[] = filas.map((x) => ({
    empleadoId: n(x.id), nombre: x.nombre ?? '', departamento: x.dep ?? null, centro: x.cc ?? null, medico: x.medico === 'true', mes: x.mes ?? '',
    bruto: n(x.bruto), salario: n(x.salario), especiales: n(x.especiales), prestaciones: n(x.prestaciones),
    afp: n(x.afp), sfs: n(x.sfs), srl: n(x.srl), infotep: n(x.infotep),
  }));
  return agruparCosto(recibos, f.por, f.desde, f.hasta);
}

/** Empleados activos al corte (fuera honorarios), con su saldo de vacaciones aprobado. */
const activos = (corte: string) => sel<{ id: number; nombre: string; ingreso: string; tomados: number; pendientes: number }>(`SELECT e.id::int,
    e.nombres || ' ' || e.apellidos AS nombre, to_char(e.ingreso, 'YYYY-MM-DD') AS ingreso,
    coalesce((SELECT sum(a.dias) FROM nomina.ausencias a WHERE a.empleado_id = e.id AND a.tipo = 'vacaciones' AND a.estado = 'aprobada' AND a.deleted_at IS NULL AND a.desde <= :c::date), 0)::float AS tomados,
    coalesce((SELECT sum(a.dias) FROM nomina.ausencias a WHERE a.empleado_id = e.id AND a.tipo = 'vacaciones' AND a.estado = 'pendiente' AND a.deleted_at IS NULL), 0)::float AS pendientes
  FROM nomina.empleados e WHERE e.deleted_at IS NULL AND e.tipo <> 'honorarios' AND e.ingreso <= :c::date AND (e.salida IS NULL OR e.salida > :c::date)
  ORDER BY e.apellidos, e.nombres`, { c: corte });

async function provisiones(f: FiltroReporteNom) {
  const corte = finMes(f.hasta), anio = Number(corte.slice(0, 4));
  const [emps, hist, pr, pv, dev] = await Promise.all([activos(corte), salarios(), params(corte), paramsVac(corte), sel<{ e: number; q: string | null; dev: string; pagada: boolean }>(`SELECT
      r.empleado_id::int AS e, CASE WHEN p.tipo = 'quincena' THEN to_char(p.quincena, 'YYYY-MM-DD') END AS q,
      coalesce(sum(CASE WHEN l.tipo = 'ingreso' THEN l.monto ELSE -l.monto END) FILTER (WHERE p.tipo = 'quincena'
        AND (l.clave = 'salario' OR l.origen_tipo = 'ausencia' OR coalesce(k.regalia, false))), 0)::text AS dev,
      bool_or(p.tipo = 'regalia') AS pagada
    FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.recibo_lineas l ON l.recibo_id = r.id
    LEFT JOIN nomina.novedades nv ON l.origen_tipo = 'novedad' AND nv.id = l.origen_id LEFT JOIN nomina.conceptos k ON k.id = nv.concepto_id
    WHERE p.estado <> 'calculada' AND extract(year FROM p.quincena) = :anio AND p.quincena <= :c::date
    GROUP BY r.empleado_id, 2`, { anio, c: corte })]);
  const v = (k: string, d: number) => pr.v(k) ?? d, divisor = v('salario_diario_divisor', 23.83);
  const pl = { divisor, plazoDias: v('liquidacion_plazo_dias', 10), preaviso: [v('preaviso_3_meses', 7), v('preaviso_6_meses', 14), v('preaviso_1_anio', 28)] as [number, number, number],
    cesantia: { m3: v('cesantia_3_meses', 6), m6: v('cesantia_6_meses', 13), anio: v('cesantia_1_5_anios', 21), anio5: v('cesantia_5_anios', 23) } };
  const tope = pr.minimo ? pr.minimo * v('regalia_tope_minimos', 5) : null, mesCorte = Number(corte.slice(5, 7));
  const pagada = new Set(dev.filter((d) => d.pagada).map((d) => d.e)), mapas = new Map<number, Map<string, number>>();
  for (const d of dev) if (d.q) mapas.set(d.e, (mapas.get(d.e) ?? new Map<string, number>()).set(d.q, n(d.dev)));
  const filas = emps.map((e) => {
    const h = hist.filter((s) => s.empleado_id === e.id).map((s) => ({ desde: s.desde, monto: n(s.monto) }));
    return provisionEmpleado({ empleadoId: e.id, nombre: e.nombre, ingreso: e.ingreso, corte, salario: salarioEn(h, corte) ?? 0, divisor,
      // Lo devengado del año hasta el corte; lo que no está en Ecognia, estimado con el salario de entonces (como la regalía, nom-7)
      devengadoAnio: mesesRegalia({ anio, ingreso: e.ingreso, salida: null, salarios: h, devengado: mapas.get(e.id) ?? new Map(), divisor })
        .filter((m) => m.mes <= mesCorte).reduce((t, m) => t + m.monto, 0),
      regaliaPagada: pagada.has(e.id), topeRegalia: tope,
      vacDisponibles: saldoVacaciones(e.ingreso, sumarDiasF(corte, 1), e.tomados, pv).disponible, pl });
  });
  return totalProvisiones(corte, filas);
}

async function vacaciones(f: FiltroReporteNom): Promise<FilaVacaciones[]> {
  const corte = finMes(f.hasta), [emps, pv] = await Promise.all([activos(corte), paramsVac(corte)]);
  return emps.map((e) => {
    const s = saldoVacaciones(e.ingreso, sumarDiasF(corte, 1), e.tomados, pv), ult = s.periodos.at(-1);
    return { empleadoId: e.id, nombre: e.nombre, ingreso: e.ingreso, anio: ult?.numero ?? 0, derecho: s.periodos.reduce((t, p) => t + p.derecho, 0),
      tomados: e.tomados, disponible: s.disponible, vencidos: s.periodos.filter((p) => p.estado === 'vencido').reduce((t, p) => t + p.saldo, 0), pendientes: e.pendientes };
  });
}

async function vencimientos(): Promise<FilaVencimiento[]> {
  const hoy = hoyRD(), limite = sumarDiasF(hoy, DIAS_AVISO_VENCE);
  const filas = await sel<{ id: number; nombre: string; tipo: string; descripcion: string; numero: string; vence: string }>(`SELECT e.id::int,
      e.nombres || ' ' || e.apellidos AS nombre, f.tipo, f.descripcion, coalesce(f.numero, '') AS numero, to_char(f.vence, 'YYYY-MM-DD') AS vence
    FROM nomina.formacion f JOIN nomina.empleados e ON e.id = f.empleado_id
    WHERE f.deleted_at IS NULL AND e.deleted_at IS NULL AND e.estado = 'activo' AND f.vence IS NOT NULL AND f.vence <= :l::date ORDER BY f.vence`, { l: limite });
  const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  return filas.map((x) => ({ empleadoId: x.id, nombre: x.nombre, tipo: x.tipo, descripcion: x.descripcion, numero: x.numero, vence: x.vence,
    dias: dias(hoy, x.vence), estado: x.vence < hoy ? 'vencido' : 'por_vencer' }));
}

export async function verReporte(q: Quien, s: URLSearchParams): Promise<ReporteNomina> {
  const f = filtroDe(s), detalle = veDetalle(q);
  const base = { desde: f.desde, hasta: f.hasta, detalle };
  if (f.tipo === 'costo') {
    if (!detalle && AGRUPAR_PERSONAL.includes(f.por)) throw new HttpError(403, 'Lo de cada persona solo lo ve quien calcula o aprueba la nómina.', 'por');
    return { tipo: 'costo', ...base, costo: await costo(f) };
  }
  // Provisiones, vacaciones y vencimientos son por persona: quien solo ve Nómina recibe los totales (D5)
  if (f.tipo === 'provisiones') {
    const p = await provisiones(f);
    return { tipo: 'provisiones', ...base, provisiones: detalle ? p : { ...p, filas: [] } };
  }
  if (!detalle) throw new HttpError(403, 'Este reporte es por persona: solo lo ve quien calcula o aprueba la nómina.', 'tipo');
  if (f.tipo === 'vacaciones') return { tipo: 'vacaciones', ...base, vacaciones: await vacaciones(f) };
  return { tipo: 'vencimientos', ...base, vencimientos: await vencimientos() };
}
