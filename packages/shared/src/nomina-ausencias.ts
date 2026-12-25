/**
 * Vacaciones, licencias y permisos (nom-8v, aprobado por Carlos el 15-dic-2026: D1–D8 de docs/propuesta-nom-vacaciones.md).
 * Puro: la API junta los datos (parámetros, feriados, lo aprobado) y aquí se cuentan días, saldos y líneas del recibo.
 * - D1: días por antigüedad como parámetros con vigencia; D2: un período por aniversario, el saldo viejo se acumula y avisa.
 * - D3: días laborables (sin domingos ni feriados; el sábado si el centro abre). D4: se pagan en la quincena anterior.
 * - D5: licencia con subsidio del SFS: el centro paga los 3 primeros días y, si quiere, completa el resto.
 * - D6: el permiso sin goce descuenta en la quincena con el salario diario (÷ 23.83; la hora, ÷ 8).
 */
import { z } from 'zod';
import { parametroVigente, type ParametroNomina } from './nomina.js';
import type { LineaRecibo } from './nomina-calculo.js';

export const TIPOS_AUSENCIA = ['vacaciones', 'enfermedad', 'maternidad', 'matrimonio', 'fallecimiento', 'paternidad', 'permiso'] as const;
export type TipoAusencia = (typeof TIPOS_AUSENCIA)[number];
export const NOMBRE_AUSENCIA: Record<TipoAusencia, string> = {
  vacaciones: 'Vacaciones', enfermedad: 'Licencia por enfermedad', maternidad: 'Licencia por maternidad', matrimonio: 'Licencia por matrimonio',
  fallecimiento: 'Licencia por fallecimiento', paternidad: 'Licencia por paternidad', permiso: 'Permiso',
};
export const ESTADOS_AUSENCIA = ['pendiente', 'aprobada', 'rechazada', 'anulada'] as const;
export type EstadoAusencia = (typeof ESTADOS_AUSENCIA)[number];
/** Las que paga en parte el SFS (D5). */
export const CON_SUBSIDIO: readonly TipoAusencia[] = ['enfermedad', 'maternidad'];
/** Días que da la ley (◐ CT art. 54; maternidad: 14 semanas corridas). Solo sugieren el «hasta» en el formulario. */
export const DIAS_LICENCIA: Partial<Record<TipoAusencia, { dias: number; corridos: boolean }>> = {
  matrimonio: { dias: 5, corridos: false }, fallecimiento: { dias: 3, corridos: false }, paternidad: { dias: 2, corridos: false },
  maternidad: { dias: 98, corridos: true },
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fecha = (msg: string) => z.string().regex(FECHA, msg);
export const ausenciaSchema = z.object({
  id: z.number().int().positive().optional(),
  empleado_id: z.number({ message: 'Elige el empleado.' }).int().positive('Elige el empleado.'),
  tipo: z.enum(TIPOS_AUSENCIA, { message: 'Elige el tipo de ausencia.' }),
  desde: fecha('Elige el primer día.'),
  hasta: fecha('Elige el último día.'),
  horas: z.number().positive('Las horas deben ser más de 0.').max(12, 'Un permiso por horas es de hasta 12 horas; por más, pídelo por días.').nullable().default(null),
  con_goce: z.boolean().default(true),
  hospitalizado: z.boolean().default(false),
  motivo: z.string().trim().max(300, 'El motivo es de hasta 300 letras.').nullable().default(null),
}).refine((d) => d.hasta >= d.desde, { message: 'El último día no puede ser antes del primero.', path: ['hasta'] })
  .refine((d) => d.horas === null || (d.tipo === 'permiso' && d.desde === d.hasta), { message: 'Por horas solo se pide un permiso de un día.', path: ['horas'] });
export type AusenciaEntrada = z.input<typeof ausenciaSchema>;
export const revisarAusenciasSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Elige al menos una ausencia.').max(100),
  decision: z.enum(['aprobar', 'rechazar']),
  nota: z.string().trim().max(300, 'La nota es de hasta 300 letras.').nullable().default(null),
}).refine((d) => d.decision === 'aprobar' || !!d.nota, { message: 'Escribe por qué se rechaza.', path: ['nota'] });
export const anularAusenciaSchema = z.object({
  id: z.number().int().positive(),
  nota: z.string().trim().min(5, 'Escribe por qué se anula (al menos 5 letras).').max(300, 'La nota es de hasta 300 letras.'),
});
export const cobroSubsidioSchema = z.object({
  id: z.number().int().positive(),
  monto: z.number().positive('Escribe lo que pagó la SISALRIL.'),
  fecha: fecha('Elige la fecha del cobro.'),
});

// ── D3 · Días laborables ──
export interface CalendarioLaboral { feriados: readonly string[]; sabado: boolean }
const dia = (f: string) => new Date(`${f}T12:00:00Z`);
const txt = (d: Date) => d.toISOString().slice(0, 10);
export function sumarDiasF(f: string, n: number): string {
  const d = dia(f); d.setUTCDate(d.getUTCDate() + n); return txt(d);
}
/** Días laborables entre dos fechas (incluidas): no cuentan domingos ni feriados; el sábado solo si el centro abre. */
export function diasAusencia(desde: string, hasta: string, cal: CalendarioLaboral): number {
  if (hasta < desde) return 0;
  const fer = new Set(cal.feriados);
  let n = 0;
  for (let d = dia(desde); d <= dia(hasta); d.setUTCDate(d.getUTCDate() + 1)) {
    const w = d.getUTCDay();
    if (w === 0 || (w === 6 && !cal.sabado) || fer.has(txt(d))) continue;
    n += 1;
  }
  return n;
}
/** Días corridos (para el subsidio del SFS, que cuenta todos los días de la licencia). */
export const diasCorridos = (desde: string, hasta: string) =>
  hasta < desde ? 0 : Math.round((dia(hasta).getTime() - dia(desde).getTime()) / 86_400_000) + 1;

// ── D1 · Parámetros ──
export interface ParamsVacaciones { dias1: number; dias5: number; pago5: number; escala: number[]; subsidio: { enfermedad: number; hospital: number; maternidad: number } }
export function paramsVacaciones(lista: readonly ParametroNomina[], f: string): ParamsVacaciones {
  const v = (k: string, def: number) => parametroVigente(lista, `${k}`, f)?.valor ?? def;
  return {
    dias1: v('vac_dias_1_anio', 14), dias5: v('vac_dias_5_anios', 18), pago5: v('vac_pago_5_anios', 18),
    escala: [5, 6, 7, 8, 9, 10, 11].map((m) => v(`vac_primer_anio_${m}m`, m + 1)),
    subsidio: { enfermedad: v('sfs_subsidio_enfermedad', 60), hospital: v('sfs_subsidio_hospital', 40), maternidad: v('sfs_subsidio_maternidad', 100) },
  };
}

// ── D2 · Períodos y saldo ──
export function sumarAnios(f: string, n: number): string {
  const [y, m, d] = [Number(f.slice(0, 4)) + n, f.slice(5, 7), f.slice(8, 10)];
  return m === '02' && d === '29' ? `${y}-02-28` : `${y}-${m}-${d}`;
}
export function mesesCumplidos(desde: string, hasta: string): number {
  if (hasta < desde) return 0;
  let m = (Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4))) * 12 + Number(hasta.slice(5, 7)) - Number(desde.slice(5, 7));
  if (Number(hasta.slice(8, 10)) < Number(desde.slice(8, 10))) m -= 1;
  return Math.max(0, m);
}
export interface PeriodoVac {
  numero: number; trabajadoDesde: string; trabajadoHasta: string; disponibleDesde: string; vence: string;
  derecho: number; pago: number; tomados: number; saldo: number; estado: 'ganandose' | 'disponible' | 'vencido';
}
export interface SaldoVacaciones { periodos: PeriodoVac[]; disponible: number; avisos: string[] }

/** Un período por año trabajado; lo tomado se descuenta del más viejo. Antes del primer año, lo proporcional (art. 180). */
export function saldoVacaciones(ingreso: string, f: string, tomados: number, p: ParamsVacaciones): SaldoVacaciones {
  const anios = Math.floor(mesesCumplidos(ingreso, f) / 12);
  const periodos: PeriodoVac[] = [];
  if (anios === 0) {
    const m = mesesCumplidos(ingreso, f), derecho = m >= 5 ? (p.escala[Math.min(m, 11) - 5] ?? 0) : 0;
    periodos.push({ numero: 1, trabajadoDesde: ingreso, trabajadoHasta: sumarDiasF(sumarAnios(ingreso, 1), -1), disponibleDesde: sumarAnios(ingreso, 1),
      vence: sumarAnios(ingreso, 2), derecho, pago: derecho, tomados: 0, saldo: derecho, estado: 'ganandose' });
  }
  for (let k = 1; k <= anios; k++) {
    const derecho = k >= 5 ? p.dias5 : p.dias1, pago = k >= 5 ? p.pago5 : p.dias1;
    periodos.push({ numero: k, trabajadoDesde: sumarAnios(ingreso, k - 1), trabajadoHasta: sumarDiasF(sumarAnios(ingreso, k), -1),
      disponibleDesde: sumarAnios(ingreso, k), vence: sumarAnios(ingreso, k + 1), derecho, pago, tomados: 0, saldo: derecho, estado: 'disponible' });
  }
  let resto = tomados;
  for (const x of periodos) {
    const t = Math.min(x.saldo, resto);
    x.tomados = t; x.saldo = x.derecho - t; resto -= t;
    if (x.estado === 'disponible' && x.vence <= f && x.saldo > 0) x.estado = 'vencido';
  }
  const ult = periodos.at(-1);
  if (ult && resto > 0) { ult.tomados += resto; ult.saldo -= resto; } // tomó por adelantado: queda en negativo
  const avisos = periodos.filter((x) => x.estado === 'vencido').map((x) => `El período ${x.numero} venció el ${x.vence} con ${x.saldo} día(s) sin tomar: dáselos cuanto antes (CT art. 177).`);
  return { periodos, disponible: periodos.reduce((s, x) => s + x.saldo, 0), avisos };
}
/** Días de pago de unas vacaciones: si tras 5 años se pagan más que los que se descansan, en proporción (D1). */
export function diasPagoVacaciones(dias: number, s: SaldoVacaciones): number {
  const x = s.periodos.find((p) => p.saldo > 0) ?? s.periodos.at(-1);
  return !x || !x.derecho ? dias : Math.round(((dias * x.pago) / x.derecho) * 100) / 100;
}

// ── D5 · Subsidio del SFS (estimado: lo fija la SISALRIL con el salario cotizable de 6 meses) ──
export function rangoSubsidio(tipo: TipoAusencia, desde: string, hasta: string): [string, string] | null {
  if (tipo === 'maternidad') return [desde, hasta];
  if (tipo === 'enfermedad') { const d = sumarDiasF(desde, 3); return d <= hasta ? [d, hasta] : null; }
  return null;
}
export function subsidioEsperado(tipo: TipoAusencia, desde: string, hasta: string, mensual: number, hospitalizado: boolean, p: ParamsVacaciones): number | null {
  const r = rangoSubsidio(tipo, desde, hasta);
  if (!r) return CON_SUBSIDIO.includes(tipo) ? 0 : null;
  const pct = tipo === 'maternidad' ? p.subsidio.maternidad : hospitalizado ? p.subsidio.hospital : p.subsidio.enfermedad;
  return Math.round(((mensual / 30) * diasCorridos(r[0], r[1]) * pct) / 100 * 100) / 100;
}

// ── Líneas del recibo ──
export type ModoAusencia = 'vac_pago' | 'vac_descanso' | 'sin_goce' | 'subsidio';
export interface AusenciaCalculo { id: number; modo: ModoAusencia; dias: number; horas: number | null; rango: string }
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const pesos = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Ingreso de las vacaciones y lo que se resta del salario (lo ya pagado, el permiso sin goce, lo que cubre el SFS). */
export function lineasAusencias(aus: readonly AusenciaCalculo[], diario: number, salario: number): LineaRecibo[] {
  const out: LineaRecibo[] = [];
  let tope = salario; // lo que se resta nunca pasa del salario de la quincena
  for (const a of aus) {
    const monto = r2(a.horas ? (diario / 8) * a.horas : diario * a.dias);
    if (monto <= 0) continue;
    const base = a.horas ? `${a.horas} h × ${pesos(r2(diario / 8))} (diario ÷ 8)` : `${a.dias} día(s) × ${pesos(diario)}`;
    if (a.modo === 'vac_pago') {
      out.push({ clave: 'vacaciones', nombre: 'Vacaciones', tipo: 'ingreso', monto, explica: `Vacaciones del ${a.rango}: ${base}. Se pagan antes de salir (CT art. 181).`, origen: { tipo: 'ausencia', id: a.id } });
      continue;
    }
    const resta = r2(Math.min(monto, tope));
    if (resta <= 0) continue;
    tope = r2(tope - resta);
    const [clave, nombre, porque] = a.modo === 'vac_descanso' ? ['vacaciones_pagadas', 'Vacaciones ya pagadas', 'se pagaron por adelantado']
      : a.modo === 'sin_goce' ? ['permiso_sin_goce', 'Permiso sin goce', 'permiso sin goce de sueldo']
        : ['licencia_sfs', 'Licencia cubierta por el SFS', 'los paga el subsidio del SFS'];
    out.push({ clave, nombre, tipo: 'ingreso', monto: -resta, explica: `Del ${a.rango}: ${base}, ${porque}.${resta < monto ? ' Tope: el salario de la quincena.' : ''}`, origen: { tipo: 'ausencia', id: a.id } });
  }
  return out;
}

// ── Lo que viaja a la pantalla ──
export interface AusenciaFila {
  id: number; empleado_id: number; empleado: string; codigo: string; tipo: TipoAusencia; desde: string; hasta: string;
  horas: number | null; dias: number; dias_pago: number; con_goce: boolean; hospitalizado: boolean; estado: EstadoAusencia;
  motivo: string | null; nota_estado: string | null; subsidio_esperado: number | null; subsidio_cobrado: number | null;
  quincena_pago: string | null; registrado_por: string | null; revisado_por: string | null; medico: boolean; propia: boolean;
  /** la ausencia es de quien consulta: no la edita (la API responde 403) */
  suya: boolean;
}
export interface ListaAusencias { filas: AusenciaFila[]; total: number; porPagina: number; pendientes: number }
export interface CitaChoque { id: number; fecha: string; hora: string; paciente: string }
