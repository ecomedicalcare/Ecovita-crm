/**
 * Salidas y liquidación (nom-8, D1–D9 de docs/propuesta-nom-salidas.md, aprobada por Carlos el 15-dic-2026). Puro.
 * Código de Trabajo, Ley 16-92 (la reforma sigue en el Congreso): las cifras van en Parámetros con vigencia.
 * - Preaviso (art. 76) y cesantía (art. 80) según la causa; el salario diario es el promedio del último año ÷ 23.83 (D2).
 * - Derechos adquiridos: salario pendiente, vacaciones no disfrutadas (arts. 177, 180 y 182) y regalía proporcional (art. 220).
 */
import { z } from 'zod';
import { finQuincena, salarioQuincena } from './nomina-calculo.js';
import { mesesCumplidos, saldoVacaciones, sumarAnios, sumarDiasF, type ParamsVacaciones } from './nomina-ausencias.js';
import { quincenaDe, sumarQuincenas } from './nomina-prestamos.js';
import { pesosRD, salarioEn } from './nomina-regalia.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

// ── Causas (D1) ──
export const CAUSAS_SALIDA = ['desahucio', 'renuncia', 'despido', 'dimision', 'mutuo'] as const;
export type CausaSalida = (typeof CAUSAS_SALIDA)[number];
export const NOMBRE_CAUSA: Record<CausaSalida, string> = {
  desahucio: 'Desahucio (la clínica termina el contrato)', renuncia: 'Renuncia', despido: 'Despido justificado',
  dimision: 'Dimisión justificada', mutuo: 'Mutuo acuerdo',
};
/** Qué paga cada causa además de los derechos adquiridos (propuesta §2). */
export function prestacionesDe(causa: CausaSalida, preavisoDado: boolean): { preaviso: boolean; cesantia: boolean } {
  if (causa === 'desahucio') return { preaviso: !preavisoDado, cesantia: true };
  if (causa === 'dimision') return { preaviso: true, cesantia: true };
  return { preaviso: false, cesantia: false };
}
/**
 * Plazo de la clínica para comunicar la terminación a Trabajo: 48 horas el despido y 3 días el desahucio (arts. 77 y 91).
 * La dimisión la comunica el trabajador (art. 100).
 */
export function plazoDgt(causa: CausaSalida, aviso: string): string | null {
  if (causa === 'despido') return sumarDiasF(aviso, 2);
  if (causa === 'desahucio') return sumarDiasF(aviso, 3);
  return null;
}

// ── Antigüedad y escalas ──
export interface ParamsLiquidacion {
  divisor: number; plazoDias: number;
  preaviso: [number, number, number]; // 3 a 6 meses, 6 a 12 meses, más de 1 año
  cesantia: { m3: number; m6: number; anio: number; anio5: number }; // por tramo y por año
}
export interface Antiguedad { meses: number; anios: number; resto: number; texto: string }
/** Meses cumplidos del ingreso al último día trabajado (incluido). */
export function antiguedadSalida(ingreso: string, salida: string): Antiguedad {
  const meses = mesesCumplidos(ingreso, sumarDiasF(salida, 1)), anios = Math.floor(meses / 12), resto = meses % 12;
  const partes = [anios ? `${anios} año${anios > 1 ? 's' : ''}` : '', resto ? `${resto} mes${resto > 1 ? 'es' : ''}` : ''].filter(Boolean);
  return { meses, anios, resto, texto: partes.join(' y ') || 'menos de 1 mes' };
}
export function diasPreaviso(meses: number, p: ParamsLiquidacion): number {
  return meses < 3 ? 0 : meses < 6 ? p.preaviso[0] : meses < 12 ? p.preaviso[1] : p.preaviso[2];
}
/** Cesantía: por tramo antes del año; después, por año (23 si pasa de 5 años) y la fracción por su tramo (◐ art. 80). */
export function diasCesantia(a: Antiguedad, p: ParamsLiquidacion): { dias: number; explica: string } {
  const tramo = (m: number) => (m >= 6 ? p.cesantia.m6 : m >= 3 ? p.cesantia.m3 : 0);
  if (a.meses < 12) return { dias: tramo(a.meses), explica: a.meses < 3 ? 'Menos de 3 meses: no hay cesantía.' : `${a.meses} meses: ${tramo(a.meses)} días.` };
  const porAnio = a.meses > 60 ? p.cesantia.anio5 : p.cesantia.anio, frac = tramo(a.resto);
  return { dias: a.anios * porAnio + frac, explica: `${a.anios} año(s) × ${porAnio} días${frac ? ` + ${frac} días por ${a.resto} meses` : ''}.` };
}

// ── D2 · Salario promedio del último año ──
export interface EntradaPromedio {
  ingreso: string; salida: string; divisor: number;
  salarios: readonly { desde: string; monto: number }[];
  devengado: ReadonlyMap<string, number>; // quincena aprobada → salario + conceptos del salario ordinario
}
export interface Promedio { mensual: number; diario: number; quincenas: number; estimadas: number; explica: string }
/** Promedio mensual de las quincenas completas del último año (las que no están en Ecognia, con el salario de entonces). */
export function salarioPromedio(e: EntradaPromedio): Promedio {
  const desdeAnio = sumarDiasF(sumarAnios(e.salida, -1), 1), desde = e.ingreso > desdeAnio ? e.ingreso : desdeAnio;
  let q = quincenaDe(desde);
  if (q < desde) q = sumarQuincenas(q, 1); // la quincena en que entró va incompleta: no entra en el promedio
  const qSal = quincenaDe(e.salida), hasta = e.salida === finQuincena(qSal) ? qSal : sumarQuincenas(qSal, -1);
  let total = 0, n = 0, est = 0;
  for (; q <= hasta; q = sumarQuincenas(q, 1)) {
    const real = e.devengado.get(q);
    if (real !== undefined) { total += real; n++; continue; }
    const s = salarioEn(e.salarios, finQuincena(q));
    if (s === null) continue;
    total += salarioQuincena({ quincena: q, salarioMensual: s, ingreso: e.ingreso, salida: null }, e.divisor).monto; n++; est++;
  }
  const div = `÷ ${e.divisor}`;
  if (!n) {
    const s = salarioEn(e.salarios, e.salida) ?? 0;
    return { mensual: s, diario: r2(s / e.divisor), quincenas: 0, estimadas: 0, explica: `No completó una quincena: salario vigente ${pesosRD(s)} ${div}.` };
  }
  const mensual = r2((total / n) * 2);
  return { mensual, diario: r2(mensual / e.divisor), quincenas: n, estimadas: est,
    explica: `Promedio de ${n} quincena(s) del último año${est ? ` (${est} estimada(s) con el salario de entonces)` : ''}: ${pesosRD(mensual)} al mes ${div}.` };
}

// ── Vacaciones no disfrutadas ──
export interface VacacionesPendientes { dias: number; vencidas: number; proporcional: number; explica: string }
/** Lo que queda de los años cumplidos más la proporción del año en curso (art. 182; con la escala del art. 180 ◐). */
export function vacacionesPendientes(ingreso: string, salida: string, tomados: number, p: ParamsVacaciones): VacacionesPendientes {
  const fin = sumarDiasF(salida, 1), s = saldoVacaciones(ingreso, fin, tomados, p);
  const anios = Math.floor(mesesCumplidos(ingreso, fin) / 12);
  const cumplidos = s.periodos.filter((x) => x.estado !== 'ganandose').reduce((t, x) => t + x.saldo, 0);
  let proporcional = 0;
  if (anios === 0) proporcional = s.periodos[0]?.saldo ?? 0;
  else { const m = mesesCumplidos(sumarAnios(ingreso, anios), fin); proporcional = m >= 5 ? (p.escala[Math.min(m, 11) - 5] ?? 0) : 0; }
  const dias = Math.max(0, r2(cumplidos + proporcional));
  const partes = [cumplidos ? `${cumplidos} día(s) de años cumplidos` : '', proporcional ? `${proporcional} día(s) proporcionales del año en curso` : ''].filter(Boolean);
  return { dias, vencidas: cumplidos, proporcional, explica: partes.length ? `${partes.join(' + ')}.` : 'No le quedan vacaciones por disfrutar.' };
}

// ── Lo que viaja a la pantalla ──
export interface RenglonLiquidacion {
  clave: string; nombre: string; dias: number | null; base: number | null; monto: number; articulo: string; explica: string; exento: boolean;
}
export interface DetalleLiquidacion {
  id: number; empleadoId: number; nombre: string; documento: string; cargo: string;
  causa: CausaSalida; aviso: string; salida: string; ingreso: string; preavisoDado: boolean;
  pactado: number | null; notaPactado: string | null; motivo: string;
  antiguedad: Antiguedad; promedio: Promedio;
  renglones: RenglonLiquidacion[]; // lo que se paga y se descuenta
  referencia: { preaviso: number; cesantia: number } | null; // mutuo acuerdo: lo que daría la ley (D5)
  pendientes: string[]; // la bonificación y lo que no alcanzó (D4, D6)
  plazos: { pago: string; dgt: string | null; dgtComunicada: string | null };
}

const FECHA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.');
export const salidaSchema = z.object({
  id: z.coerce.number().int().positive().optional(), // la corrida (periodo) de la liquidación, para corregirla antes de aprobar
  empleado: z.coerce.number().int().positive(),
  causa: z.enum(CAUSAS_SALIDA, { message: 'Elige la causa de la salida.' }),
  aviso: FECHA, salida: FECHA,
  preaviso_dado: z.boolean().default(false),
  pactado: z.coerce.number().min(0, 'El monto no puede ser negativo.').max(1e10).nullable().optional().default(null),
  nota_pactado: z.string().trim().max(500).optional().default(''),
  motivo: z.string().trim().min(3, 'Escribe el motivo de la salida.').max(300),
}).superRefine((d, x) => {
  if (d.salida < d.aviso) x.addIssue({ code: 'custom', path: ['salida'], message: 'El último día no puede ser antes del aviso.' });
  if (d.causa === 'mutuo' && d.pactado && d.nota_pactado.length < 10)
    x.addIssue({ code: 'custom', path: ['nota_pactado'], message: 'Explica lo pactado (mínimo 10 letras).' });
});
export type SalidaEntrada = z.infer<typeof salidaSchema>;
export const anularLiquidacionSchema = z.object({
  id: z.coerce.number().int().positive(),
  nota: z.string().trim().min(10, 'Explica por qué se anula (mínimo 10 letras).').max(500),
});
export const dgtLiquidacionSchema = z.object({ id: z.coerce.number().int().positive(), fecha: FECHA });
