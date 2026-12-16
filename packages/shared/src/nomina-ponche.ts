/**
 * Ponche pon-1 · horarios (aprobado por Carlos el 15-dic-2026, docs/propuesta-ponche.md D1–D3, D9, D11).
 * Puro: esquemas de turno, asignación, geocerca y reglas, y el cálculo de la jornada de un día.
 * - D1: turno fijo (lunes a domingo), rotativo (ciclo de N días) o guardia (12 o 24 h y días de descanso); puede cruzar
 *   la medianoche; el ciclo lleva al menos un día de descanso (CT art. 163, 36 h seguidas).
 * - D9: el almuerzo es parte del día (minutos reales, sin redondeo) y no cuenta como tiempo trabajado (CT art. 157).
 * - Se guarda la entrada y la duración, no la salida: así un turno de 19:00 a 07:00 no es ambiguo.
 */
import { z } from 'zod';

export const TIPOS_TURNO = ['fijo', 'rotativo', 'guardia'] as const;
export type TipoTurno = (typeof TIPOS_TURNO)[number];
export const NOMBRE_TIPO_TURNO: Record<TipoTurno, string> = { fijo: 'Fijo', rotativo: 'Rotativo', guardia: 'Guardia' };
export const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const diaTurnoSchema = z.object({
  trabaja: z.boolean(),
  entrada: z.string().regex(HORA, 'Escribe la hora de entrada (HH:MM).').nullable().default(null),
  duracion_min: z.number().int().min(30, 'Un día de trabajo dura al menos 30 minutos.').max(1440, 'Un día de trabajo dura hasta 24 horas.').nullable().default(null),
  almuerzo_min: z.number().int().min(0).max(180, 'El almuerzo es de hasta 3 horas.').default(0),
});
export type DiaTurno = z.infer<typeof diaTurnoSchema>;

export const turnoSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Escribe el nombre del turno.').max(60, 'El nombre es de hasta 60 letras.'),
  tipo: z.enum(TIPOS_TURNO, { message: 'Elige el tipo de turno.' }),
  dias: z.array(diaTurnoSchema).min(2, 'El ciclo tiene al menos 2 días.').max(28, 'El ciclo es de hasta 28 días.'),
}).superRefine((t, c) => {
  if (t.tipo === 'fijo' && t.dias.length !== 7) c.addIssue({ code: 'custom', path: ['dias'], message: 'Un turno fijo tiene los 7 días de la semana.' });
  t.dias.forEach((d, i) => {
    if (!d.trabaja) return;
    if (!d.entrada || !d.duracion_min) c.addIssue({ code: 'custom', path: ['dias', i], message: `Falta la entrada o la duración del día ${i + 1}.` });
    else if (d.almuerzo_min >= d.duracion_min) c.addIssue({ code: 'custom', path: ['dias', i], message: `El almuerzo del día ${i + 1} es más largo que la jornada.` });
  });
  if (!t.dias.some((d) => d.trabaja)) c.addIssue({ code: 'custom', path: ['dias'], message: 'El turno no tiene ningún día de trabajo.' });
  if (t.dias.every((d) => d.trabaja)) c.addIssue({ code: 'custom', path: ['dias'], message: 'Falta el día de descanso: la ley pide al menos 36 horas seguidas por semana.' });
});
export type TurnoEntrada = z.infer<typeof turnoSchema>;

export const asignarTurnoSchema = z.object({
  empleado_id: z.number({ message: 'Elige el empleado.' }).int().positive('Elige el empleado.'),
  turno_id: z.number({ message: 'Elige el turno.' }).int().positive('Elige el turno.'),
  sucursal_id: z.number().int().positive().nullable().default(null),
  desde: z.string().regex(FECHA, 'Elige desde cuándo.'),
  inicio_ciclo: z.string().regex(FECHA, 'Elige el día 1 del ciclo.').nullable().default(null),
});
export type AsignarTurno = z.infer<typeof asignarTurnoSchema>;

/** Geocerca de la sede (D3): 150 m por defecto. */
export const sedePoncheSchema = z.object({
  id: z.number().int().positive(),
  lat: z.number({ message: 'Escribe la latitud.' }).min(-90).max(90),
  lng: z.number({ message: 'Escribe la longitud.' }).min(-180).max(180),
  radio_m: z.number().int().min(50, 'El radio es de al menos 50 m.').max(1000, 'El radio es de hasta 1,000 m.'),
});

const pct = (max: number) => z.number().min(0).max(max);
export const configPoncheSchema = z.object({
  tolerancia_min: z.number().int().min(0).max(60, 'La tolerancia es de hasta 60 minutos.'),
  nocturno_desde: z.string().regex(HORA, 'Escribe la hora (HH:MM).'),
  nocturno_hasta: z.string().regex(HORA, 'Escribe la hora (HH:MM).'),
  recargo_nocturno: pct(200),
  horas_semana: z.number().min(1).max(80),
  horas_tramo1: z.number().min(1).max(120),
  recargo_extra1: pct(200),
  recargo_extra2: pct(300),
  tope_trimestre: z.number().int().min(0).max(500),
  recargo_feriado: pct(300),
  /** pon-4a (A2): la tardanza se registra y avisa; solo se descuenta si se enciende esto. */
  descontar_tardanzas: z.boolean().default(false),
  /** pon-3a (R3): dos marcas del reloj de la misma persona en menos de estos minutos cuentan como una. */
  rebote_min: z.number().int().min(0).max(30, 'Hasta 30 minutos.').default(2),
}).refine((c) => c.horas_tramo1 > c.horas_semana, { path: ['horas_tramo1'], message: 'El segundo tramo empieza después de la jornada semanal.' });
export type ConfigPonche = z.infer<typeof configPoncheSchema>;

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const hora = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Qué día del turno toca en `fecha`: el día de la semana (fijo) o la posición en el ciclo contada desde `inicioCiclo`. */
export function indiceDia(t: { tipo: TipoTurno; dias: unknown[] }, inicioCiclo: string, fecha: string): number {
  if (t.tipo === 'fijo') return (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7;
  const n = t.dias.length;
  return ((diasEntre(inicioCiclo, fecha) % n) + n) % n;
}

export interface Jornada { trabaja: boolean; entrada: string | null; salida: string | null; cruza: boolean; almuerzo_min: number; minutos: number }
/** La jornada de un día: entrada, salida (con «cruza» si termina al día siguiente) y minutos trabajados sin el almuerzo. */
export function jornadaDe(d: DiaTurno): Jornada {
  if (!d.trabaja || !d.entrada || !d.duracion_min) return { trabaja: false, entrada: null, salida: null, cruza: false, almuerzo_min: 0, minutos: 0 };
  const fin = minutos(d.entrada) + d.duracion_min;
  return { trabaja: true, entrada: d.entrada, salida: hora(fin), cruza: fin > 1440, almuerzo_min: d.almuerzo_min, minutos: d.duracion_min - d.almuerzo_min };
}

/** Horas de trabajo de una semana del turno (el ciclo se lleva a 7 días): sirve para avisar si pasa de la jornada legal. */
export function horasSemana(t: { tipo: TipoTurno; dias: DiaTurno[] }): number {
  const total = t.dias.reduce((s, d) => s + jornadaDe(d).minutos, 0);
  return Math.round(((t.tipo === 'fijo' ? total : (total * 7) / t.dias.length) / 60) * 100) / 100;
}

/** Minutos de la jornada que caen en el horario nocturno (D11; el recargo se calcula en pon-4). */
export function minutosNocturnos(d: DiaTurno, desde: string, hasta: string): number {
  const j = jornadaDe(d);
  if (!j.trabaja || !d.entrada || !d.duracion_min) return 0;
  const a = minutos(d.entrada), b = a + d.duracion_min, nd = minutos(desde), nh = minutos(hasta);
  let n = 0;
  // Se revisan las franjas nocturnas del día anterior, del mismo y del siguiente
  for (const base of [-1440, 0, 1440]) {
    const ini = base + nd, fin = base + (nh <= nd ? nh + 1440 : nh);
    n += Math.max(0, Math.min(b, fin) - Math.max(a, ini));
  }
  return n;
}

/** Resumen corto para la lista: «Lun–Vie 08:00–17:00 · Sáb 08:00–12:00» o «Guardia de 24 h · descansa 2 días». */
export function resumenTurno(t: { tipo: TipoTurno; dias: DiaTurno[] }): string {
  if (t.tipo !== 'fijo') {
    const trabajo = t.dias.filter((d) => d.trabaja);
    const descanso = t.dias.length - trabajo.length;
    if (t.tipo === 'guardia' && trabajo.length === 1) return `Guardia de ${Math.round(trabajo[0]!.duracion_min! / 60)} h desde las ${trabajo[0]!.entrada} · descansa ${descanso} ${descanso === 1 ? 'día' : 'días'}`;
    return `Ciclo de ${t.dias.length} días: ${trabajo.length} de trabajo y ${descanso} de descanso`;
  }
  const clave = (d: DiaTurno) => { const j = jornadaDe(d); return j.trabaja ? `${j.entrada}–${j.salida}` : ''; };
  const partes: string[] = [];
  for (let i = 0; i < 7;) {
    const k = clave(t.dias[i]!);
    let f = i;
    while (f + 1 < 7 && clave(t.dias[f + 1]!) === k) f++;
    if (k) partes.push(`${DIAS_CORTOS[i]}${f > i ? `–${DIAS_CORTOS[f]}` : ''} ${k}`);
    i = f + 1;
  }
  return partes.join(' · ');
}

/** Lo que devuelve la API para Ponche › Horarios. */
export interface TurnoFila { id: number; nombre: string; tipo: TipoTurno; dias: DiaTurno[]; personas: number }
export interface AsignacionFila {
  empleado_id: number; nombre: string; cargo: string | null; medico: boolean;
  turno_id: number | null; turno: string | null; sucursal_id: number | null; sede: string | null; desde: string | null; inicio_ciclo: string | null;
  /** pon-2b: si tiene PIN del kiosco */
  pin: boolean;
  /** Para un médico sin turno: su horario de la Agenda (D1, no se carga dos veces). */
  agenda: string | null;
  /** BTN-004: el turno ya asignado que empieza después de hoy (el de arriba es el vigente hoy). */
  proximo_turno: string | null; proximo_desde: string | null;
}
export interface SedePonche { id: number; nombre: string; lat: number | null; lng: number | null; radio_m: number }
export interface HorariosPonche {
  turnos: TurnoFila[]; personas: AsignacionFila[]; sedes: SedePonche[]; config: ConfigPonche;
  feriados: { fecha: string; descripcion: string }[]; editar: boolean;
}
