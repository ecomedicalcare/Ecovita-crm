/**
 * Mi empresa › Horarios y feriados = pestaña Horarios de configuracion.php (guardar_horarios, RONDA 12c/33/44):
 * horario por día con pausa, parámetros de agendamiento y feriados (activos o apagados, de medio día).
 */
export const DIAS_CFG = [[1, 'lun', 'Lunes'], [2, 'mar', 'Martes'], [3, 'mie', 'Miércoles'], [4, 'jue', 'Jueves'], [5, 'vie', 'Viernes'], [6, 'sab', 'Sábado'], [7, 'dom', 'Domingo']] as const;

export interface HorarioDiaCfg {
  /** 1 = lunes … 7 = domingo. */
  dia: number;
  activo: boolean;
  /** 'HH:MM' */
  inicio: string;
  fin: string;
  pausaInicio: string;
  pausaFin: string;
  max: number;
}
export interface FeriadoCfg {
  /** 0 = nuevo (aún sin guardar). */
  id: number;
  fecha: string;
  nombre: string;
  tipo: 'nacional' | 'interno';
  activo: boolean;
  /** 'HH:MM' = medio día (cierra a esa hora); '' = todo el día. */
  cierre: string;
}
/** Parámetros de agendamiento: [mínimo, máximo, por defecto]. */
export const PARAMS_AGENDA = {
  appointment_duration: [5, 240, 30], slot_interval_minutos: [5, 120, 30], min_booking_days: [0, 30, 1], max_booking_days: [1, 365, 90],
  // lim-3b: hasta cuántas horas antes de la cita el paciente puede cambiarla o cancelarla desde su enlace (0 = hasta la hora)
  mi_cita_horas_antes: [0, 168, 2],
  // Carlos, 30-dic-2026: días que la Papelera guarda las citas borradas. pap-5: el valor que manda es el de sistema.papelera_plazos
  papelera_citas_dias: [1, 365, 30],
} as const satisfies Record<string, readonly [number, number, number]>;
export type ParamAgenda = keyof typeof PARAMS_AGENDA;

export interface DatosHorarios {
  dias: HorarioDiaCfg[];
  params: Record<ParamAgenda, number>;
  feriados: FeriadoCfg[];
  /** Feriados oficiales de RD (Ley 139-97) de este año y el siguiente. */
  oficiales: Record<string, { fecha: string; nombre: string }[]>;
  pulso: { abierto: boolean; cierra: string; abre: string | null; citas: number; hoy: string };
  ultimo: { fecha: string; por: string } | null;
}
export interface PedidoHorarios {
  dias?: HorarioDiaCfg[];
  params?: Partial<Record<ParamAgenda, number>>;
  feriados?: { cambios?: { id: number; activo: boolean }[]; borrar?: number[]; nuevos?: Omit<FeriadoCfg, 'id' | 'activo'>[] };
}

/** Horario por defecto del CRM ($horarios_default): lunes a viernes 8–18, sábado 8–13, domingo cerrado, 50 citas. */
export const HORARIO_DEF: HorarioDiaCfg[] = DIAS_CFG.map(([d]) => ({
  dia: d, activo: d <= 6, inicio: '08:00', fin: d === 6 ? '13:00' : '18:00', pausaInicio: '', pausaFin: '', max: 50,
}));

/** Pascua (algoritmo de Gauss/Meeus), para Viernes Santo y Corpus Christi. */
function pascua(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, mes - 1, dia));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const mas = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

/** agFeriadosOficialesRD: los feriados de la Ley 139-97 (los que se mueven, al lunes más cercano). */
export function feriadosOficialesRD(y: number): { fecha: string; nombre: string }[] {
  const mover = (f: string) => {
    const d = new Date(`${f}T00:00:00Z`), n = ((d.getUTCDay() + 6) % 7) + 1;
    if (n === 2 || n === 3) return iso(mas(d, -(n - 1)));
    if (n === 4 || n === 5) return iso(mas(d, 8 - n));
    return f;
  };
  const p = pascua(y);
  const lista: [string, string, boolean][] = [
    [`${y}-01-01`, 'Año Nuevo', false], [`${y}-01-06`, 'Día de los Santos Reyes', true], [`${y}-01-21`, 'Día de la Altagracia', false],
    [`${y}-01-26`, 'Día de Duarte', true], [`${y}-02-27`, 'Día de la Independencia', false], [iso(mas(p, -2)), 'Viernes Santo', false],
    [`${y}-05-01`, 'Día del Trabajo', true], [iso(mas(p, 60)), 'Corpus Christi', false], [`${y}-08-16`, 'Día de la Restauración', y % 4 !== 0],
    [`${y}-09-24`, 'Día de las Mercedes', false], [`${y}-11-06`, 'Día de la Constitución', true], [`${y}-12-25`, 'Navidad', false],
  ];
  return lista.map(([f, nombre, m]) => ({ fecha: m ? mover(f) : f, nombre })).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
