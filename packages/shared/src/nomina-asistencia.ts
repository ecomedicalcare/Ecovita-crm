/**
 * Ponche pon-4a · asistencia (aprobado por Carlos el 16-dic-2026, docs/propuesta-ponche.md §5 A1–A8).
 * Puro: arma las jornadas con las marcas, y de ahí tardanzas, faltas, jornadas incompletas, horas extra por semana,
 * horas nocturnas y feriados o descansos trabajados. Nada se descuenta ni se paga solo: el cierre propone novedades.
 * - Los minutos son «minutos locales» de Santo Domingo (UTC−4 todo el año) contados desde 1970: así una guardia que
 *   cruza la medianoche se resta sin líos de zona horaria.
 * - Una semana (lunes a domingo) es del cierre que contiene su domingo (A5).
 */
import { z } from 'zod';
import type { TipoMarca } from './nomina-marcas.js';
import type { Jornada } from './nomina-ponche.js';

export interface MarcaAsis { tipo: TipoMarca; min: number }
export interface DiaAsis { fecha: string; jornada: Jornada | null; feriado: boolean; ausencia: boolean }
export interface ReglasAsis {
  tolerancia_min: number; nocturno_desde: string; nocturno_hasta: string; horas_semana: number; horas_tramo1: number;
}

/** Santo Domingo no cambia de hora: siempre UTC−4. */
export const minLocal = (iso: string) => Math.floor(Date.parse(iso) / 60_000) - 240;
export const minDia = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`) / 60_000;
export const fechaDe = (min: number) => new Date(min * 60_000).toISOString().slice(0, 10);
export const sumarDias = (fecha: string, n: number) => fechaDe(minDia(fecha) + n * 1440);
/** El lunes de la semana de `fecha`. */
export const lunesDe = (fecha: string) => sumarDias(fecha, -((new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7));
const hm = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
export const horas = (min: number) => Math.round((min / 60) * 100) / 100;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** A1: una jornada real, del día en que empezó. `tramos` son los ratos trabajados (sin el almuerzo). */
export interface JornadaReal { fecha: string; entrada: number; tramos: [number, number][]; completa: boolean }

/** A1: arma las jornadas con las marcas en orden. Una marca que no encaja (salida sin entrada) se ignora. */
export function armarJornadas(marcas: MarcaAsis[]): JornadaReal[] {
  const out: JornadaReal[] = [];
  let cur: JornadaReal | null = null;
  let abierto: number | null = null;
  const cerrar = (completa: boolean) => { if (cur) out.push({ ...cur, completa }); cur = null; abierto = null; };
  for (const m of [...marcas].sort((a, b) => a.min - b.min)) {
    if (m.tipo === 'entrada') {
      if (cur) cerrar(false);
      cur = { fecha: fechaDe(m.min), entrada: m.min, tramos: [], completa: false };
      abierto = m.min;
    } else if (!cur) continue;
    else if (m.tipo === 'almuerzo' && abierto != null) { cur.tramos.push([abierto, m.min]); abierto = null; }
    else if (m.tipo === 'regreso' && abierto == null) abierto = m.min;
    else if (m.tipo === 'salida' && abierto != null) { cur.tramos.push([abierto, m.min]); cerrar(true); }
  }
  if (cur) cerrar(false);
  return out;
}

const largo = (t: [number, number][]) => t.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);

/** Minutos de los tramos que caen en el horario nocturno (la franja puede cruzar la medianoche). */
export function minutosNocturnosReales(tramos: [number, number][], desde: string, hasta: string): number {
  const nd = hm(desde), nh = hm(hasta) <= nd ? hm(hasta) + 1440 : hm(hasta);
  let n = 0;
  for (const [a, b] of tramos) {
    for (let base = Math.floor(a / 1440) * 1440 - 1440; base <= b; base += 1440)
      n += Math.max(0, Math.min(b, base + nh) - Math.max(a, base + nd));
  }
  return n;
}

export type TipoDiaAsis = 'trabajo' | 'descanso' | 'feriado' | 'ausencia' | 'sin_turno';
export interface DiaResultado {
  fecha: string; tipo: TipoDiaAsis; trabajado_min: number; nocturno_min: number; tarde_min: number;
  falta: boolean; incompleta: boolean; especial_min: number; entrada: number | null;
}
export interface SemanaResultado { lunes: string; trabajado_min: number; extra1_min: number; extra2_min: number }
export interface ResumenAsis {
  dias: DiaResultado[]; semanas: SemanaResultado[];
  trabajados: number; tardanzas: number; tarde_min: number; faltas: string[]; incompletas: string[];
  extra1_min: number; extra2_min: number; nocturno_min: number; especial_min: number;
}

/**
 * La asistencia de una persona entre `desde` y `hasta`. `dias` va del lunes de la semana de `desde` hasta `hasta`, para
 * contar completas las semanas cuyo domingo cae en el rango. Los días sin turno no cuentan (A10).
 */
export function calcularAsistencia(o: { dias: DiaAsis[]; marcas: MarcaAsis[]; reglas: ReglasAsis; desde: string; hasta: string }): ResumenAsis {
  const { reglas: g, desde, hasta } = o;
  const porDia = new Map<string, JornadaReal[]>();
  for (const j of armarJornadas(o.marcas)) porDia.set(j.fecha, [...(porDia.get(j.fecha) ?? []), j]);
  const dias = o.dias.map((d): DiaResultado => {
    const js = porDia.get(d.fecha) ?? [];
    const tramos = js.flatMap((j) => j.tramos);
    const incompleta = js.some((j) => !j.completa);
    const trabajado = d.jornada ? largo(tramos) : 0;
    const tipo: TipoDiaAsis = !d.jornada ? 'sin_turno' : d.feriado ? 'feriado' : d.ausencia ? 'ausencia' : d.jornada.trabaja ? 'trabajo' : 'descanso';
    const entrada = js[0]?.entrada ?? null;
    const esperada = tipo === 'trabajo' && d.jornada?.entrada ? minDia(d.fecha) + hm(d.jornada.entrada) : null;
    const tarde = esperada != null && entrada != null ? entrada - esperada : 0;
    return {
      fecha: d.fecha, tipo, trabajado_min: trabajado, entrada,
      nocturno_min: d.jornada ? minutosNocturnosReales(tramos, g.nocturno_desde, g.nocturno_hasta) : 0,
      // A2: igual que Ponche › Hoy: los minutos pasada la entrada más la tolerancia
      tarde_min: Math.max(0, tarde - g.tolerancia_min),
      falta: tipo === 'trabajo' && js.length === 0,
      incompleta: !!d.jornada && incompleta,
      // A7: el feriado y el día de descanso trabajados llevan su recargo y no suman a la semana (no se pagan dos veces)
      especial_min: tipo === 'feriado' || tipo === 'descanso' ? trabajado : 0,
    };
  });
  const semanas: SemanaResultado[] = [];
  const base = g.horas_semana * 60, tramo1 = Math.max(0, (g.horas_tramo1 - g.horas_semana) * 60);
  for (let lunes = lunesDe(desde); sumarDias(lunes, 6) <= hasta; lunes = sumarDias(lunes, 7)) {
    const fin = sumarDias(lunes, 6);
    const t = dias.filter((d) => d.fecha >= lunes && d.fecha <= fin).reduce((s, d) => s + d.trabajado_min - d.especial_min, 0);
    const extra = Math.max(0, t - base);
    semanas.push({ lunes, trabajado_min: t, extra1_min: Math.min(extra, tramo1), extra2_min: Math.max(0, extra - tramo1) });
  }
  const rango = dias.filter((d) => d.fecha >= desde && d.fecha <= hasta);
  const suma = (f: (d: DiaResultado) => number) => rango.reduce((s, d) => s + f(d), 0);
  return {
    dias: rango, semanas,
    trabajados: rango.filter((d) => d.trabajado_min > 0).length,
    tardanzas: rango.filter((d) => d.tarde_min > 0).length,
    tarde_min: suma((d) => d.tarde_min),
    faltas: rango.filter((d) => d.falta).map((d) => d.fecha),
    incompletas: rango.filter((d) => d.incompleta).map((d) => d.fecha),
    extra1_min: semanas.reduce((s, w) => s + w.extra1_min, 0),
    extra2_min: semanas.reduce((s, w) => s + w.extra2_min, 0),
    nocturno_min: suma((d) => d.nocturno_min),
    especial_min: suma((d) => d.especial_min),
  };
}

/** Lo que el cierre propone (todo pendiente de aprobación). La hora vale el salario diario ÷ 8 (A5). */
export interface Propuesta {
  clave: 'horas_extra_35' | 'horas_extra_100' | 'recargo_nocturno' | 'feriado_trabajado'; cantidad: number; tarifa: number; monto: number;
}
export interface RecargosAsis { recargo_extra1: number; recargo_extra2: number; recargo_nocturno: number; recargo_feriado: number }

export function valorHora(salarioMensual: number, divisor = 23.83) { return salarioMensual / divisor / 8; }

export function propuestas(r: Pick<ResumenAsis, 'extra1_min' | 'extra2_min' | 'nocturno_min' | 'especial_min'>, hora: number, g: RecargosAsis): Propuesta[] {
  const linea = (clave: Propuesta['clave'], min: number, factor: number): Propuesta | null => {
    const cantidad = horas(min), tarifa = r2(hora * factor);
    const monto = r2(cantidad * tarifa);
    return monto > 0 ? { clave, cantidad, tarifa, monto } : null;
  };
  // A5: la hora extra se paga completa con su recargo. A6: el nocturno es solo el recargo, aparte y sin multiplicarse.
  return [
    linea('horas_extra_35', r.extra1_min, 1 + g.recargo_extra1 / 100),
    linea('horas_extra_100', r.extra2_min, 1 + g.recargo_extra2 / 100),
    linea('recargo_nocturno', r.nocturno_min, g.recargo_nocturno / 100),
    linea('feriado_trabajado', r.especial_min, g.recargo_feriado / 100),
  ].filter((x): x is Propuesta => x != null);
}

/** A8: aviso del tope trimestral de horas extra (80 % y 100 %). No bloquea. */
export function avisoTope(horasTrimestre: number, tope: number): 'cerca' | 'pasado' | null {
  if (tope <= 0) return null;
  if (horasTrimestre >= tope) return 'pasado';
  return horasTrimestre >= tope * 0.8 ? 'cerca' : null;
}
/** El primer día del trimestre de `fecha`. */
export const inicioTrimestre = (fecha: string) => `${fecha.slice(0, 4)}-${String(Math.floor((Number(fecha.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;

/** Lo que devuelve la API para Ponche › Cierre. */
export interface CierreFila {
  empleado_id: number; nombre: string; trabajados: number; tardanzas: number; tarde_min: number; faltas: number;
  incompletas: string[]; extra1_h: number; extra2_h: number; nocturno_h: number; especial_h: number;
  ajustes: number; sin_revisar: number; trimestre_h: number; tope: 'cerca' | 'pasado' | null; sin_salario: boolean;
}
export interface CierreAsistencia {
  quincena: string; desde: string; hasta: string; estado: 'abierta' | 'cerrada';
  cierre: { id: number; cerrado_por: string | null; cerrado_en: string; novedades: number; ausencias: number } | null;
  filas: CierreFila[]; frenos: string[]; descontar_tardanzas: boolean; tope_trimestre: number;
  editar: boolean; reabrir: boolean;
}

const QUINCENA = /^\d{4}-\d{2}-(01|16)$/;
export const cerrarAsistenciaSchema = z.object({
  quincena: z.string().regex(QUINCENA, 'Elige la quincena.'),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige hasta qué día se cierra.'),
});
export const reabrirAsistenciaSchema = z.object({
  id: z.number().int().positive(),
  motivo: z.string().trim().min(5, 'Explica por qué se reabre (al menos 5 letras).').max(300, 'El motivo es de hasta 300 letras.'),
});

/** pon-4b (A11): un aviso del ponche en la campana (una vez por persona, día y tipo). */
export interface AvisoPonche {
  /** pon-3b: 'reloj' = reloj en vivo callado (nombre = el reloj, llego = su última conexión, minutos = cuánto lleva callado). */
  id: string; tipo: 'tarde' | 'falta' | 'incompleta' | 'reloj'; empleado_id: number; nombre: string; fecha: string;
  /** Entrada esperada (HH:MM) y la hora a la que llegó, si llegó. */
  entrada: string; llego: string | null; minutos: number;
}
