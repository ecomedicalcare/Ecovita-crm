/**
 * Regalía pascual (nom-7, D1–D4 de docs/propuesta-nom-regalia.md, aprobada por Carlos el 15-dic-2026). Puro.
 * - D1: base = lo devengado en las quincenas aprobadas del año (salario + conceptos «entra en regalía»); las quincenas
 *   que no están en Ecognia se estiman con el salario de entonces. Quien prepara la nómina puede corregir la base.
 * - D3: 1/12 de la base, con tope de 5 salarios mínimos (CT art. 219); sin descuentos, ISR ni TSS (art. 222).
 * - D4: la recibe quien trabajó en el año; quien entró en el año, en proporción (la base solo cuenta lo suyo).
 */
import { z } from 'zod';
import { finQuincena, salarioQuincena, type Recibo } from './nomina-calculo.js';
import { nombreQuincena } from './nomina-prestamos.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const pesosRD = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Tipos de período ──
export const TIPOS_PERIODO = ['quincena', 'regalia', 'bonificacion', 'liquidacion'] as const;
export type TipoPeriodo = (typeof TIPOS_PERIODO)[number];
export type TipoEspecial = 'regalia' | 'bonificacion';
export const NOMBRE_TIPO_PERIODO: Record<TipoPeriodo, string> = { quincena: 'Quincena', regalia: 'Regalía pascual', bonificacion: 'Bonificación', liquidacion: 'Liquidación' };

/** Nombre para frases («la …»): la quincena, la corrida especial con su año o la liquidación con el empleado (nom-8). */
export function nombrePeriodo(tipo: TipoPeriodo, quincena: string, anio: number | null, etiqueta?: string | null): string {
  if (tipo === 'quincena') return nombreQuincena(quincena);
  if (tipo === 'liquidacion') return `liquidación de ${etiqueta || 'un empleado'}`;
  return `${tipo === 'regalia' ? 'regalía pascual' : 'bonificación'} ${anio ?? quincena.slice(0, 4)}`;
}
/** La primera letra en mayúscula, para títulos. */
export const titulo = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ── Base mes por mes ──
export type FuenteMes = 'nomina' | 'estimado' | 'mixto' | 'fuera';
export interface MesRegalia { mes: number; monto: number; fuente: FuenteMes }
export interface EntradaRegalia {
  anio: number; ingreso: string; salida: string | null;
  salarios: readonly { desde: string; monto: number }[]; // historial del salario mensual
  devengado: ReadonlyMap<string, number>; // quincena aprobada → salario + conceptos de regalía cobrados en ella
  divisor: number; // 23.83
}

/** El salario mensual vigente a una fecha, del historial. */
export const salarioEn = (salarios: EntradaRegalia['salarios'], fecha: string) =>
  [...salarios].filter((s) => s.desde <= fecha).sort((a, b) => (a.desde < b.desde ? 1 : -1))[0]?.monto ?? null;

/** Lo devengado en cada mes del año: de las quincenas aprobadas, o estimado con el salario de entonces. */
export function mesesRegalia(e: EntradaRegalia): MesRegalia[] {
  const out: MesRegalia[] = [];
  for (let m = 1; m <= 12; m++) {
    let monto = 0, nomina = 0, estimado = 0;
    for (const dia of ['01', '16']) {
      const q = `${e.anio}-${String(m).padStart(2, '0')}-${dia}`;
      const real = e.devengado.get(q);
      if (real !== undefined) { monto += real; nomina++; continue; }
      const salario = salarioEn(e.salarios, finQuincena(q));
      if (salario === null) continue;
      const s = salarioQuincena({ quincena: q, salarioMensual: salario, ingreso: e.ingreso, salida: e.salida }, e.divisor);
      if (s.monto > 0) { monto += s.monto; estimado++; }
    }
    out.push({ mes: m, monto: r2(monto), fuente: nomina && estimado ? 'mixto' : nomina ? 'nomina' : estimado ? 'estimado' : 'fuera' });
  }
  return out;
}

export interface CalculoRegalia {
  meses: MesRegalia[]; baseCalculada: number; base: number; ajustada: boolean;
  doceavo: number; tope: number | null; monto: number; topado: boolean;
}

/** D1 y D3: la base (la corregida si la hay) ÷ 12, con el tope de N salarios mínimos. */
export function calcularRegalia(meses: MesRegalia[], ajuste: number | null, minimo: number | null, topeMinimos: number): CalculoRegalia {
  const baseCalculada = r2(meses.reduce((s, m) => s + m.monto, 0));
  const base = ajuste ?? baseCalculada, doceavo = r2(base / 12);
  const tope = minimo ? r2(minimo * topeMinimos) : null;
  const monto = tope !== null ? Math.min(doceavo, tope) : doceavo;
  return { meses, baseCalculada, base, ajustada: ajuste !== null, doceavo, tope, monto, topado: tope !== null && doceavo > tope };
}

const vacio = () => ({ afp: 0, sfs: 0, dependientes: 0, isr: 0, afpEmpleador: 0, sfsEmpleador: 0, srl: 0 });

/** El recibo de la regalía: una sola línea, sin descuentos (art. 222) y sin costo para la TSS. */
export function reciboRegalia(c: CalculoRegalia, topeMinimos: number): Recibo {
  const est = c.meses.filter((m) => m.fuente === 'estimado' || m.fuente === 'mixto').length;
  const explica = `Base del año ${pesosRD(c.base)}${c.ajustada ? ' (corregida a mano)' : est ? ` (${est} mes(es) estimado(s) con el salario)` : ''} ÷ 12 = ${pesosRD(c.doceavo)}.`
    + (c.topado ? ` Tope de ${topeMinimos} salarios mínimos: ${pesosRD(c.tope!)}.` : '') + ' Sin descuentos ni impuestos (CT arts. 219 y 222).';
  const avisos = c.topado ? [{ clave: 'tope_regalia', texto: `La regalía pasa del tope de ${topeMinimos} salarios mínimos: se paga ${pesosRD(c.tope!)}.`, bloquea: false }] : [];
  return {
    lineas: c.monto > 0 ? [{ clave: 'regalia', nombre: 'Regalía pascual', tipo: 'ingreso', monto: c.monto, explica }] : [],
    bruto: c.monto, cotizable: 0, gravable: 0, descuentos: 0, neto: c.monto, dias: null, retenido: vacio(),
    costo: { afp: 0, sfs: 0, srl: 0, infotep: 0, total: 0 }, avisos, cuotasCobradas: [], cuotasCorridas: [], aplicadas: [],
  };
}

// ── Lo que viaja a la pantalla ──
export interface FilaRegalia extends CalculoRegalia {
  empleadoId: number; nombre: string;
  ajuste: { base: number; nota: string; por: string; en: string } | null;
}
export interface FilaBonificacion {
  empleadoId: number; nombre: string; salario: number; dias: number; anios: number; topeDias: number;
  parte: number; tope: number; monto: number; isr: number; infotep: number;
}
export interface DetalleBonificacion {
  utilidad: number; fuente: 'contabilidad' | 'manual'; nota: string | null; utilidadContable: number | null;
  pct: number; fondo: number; repartido: number; sobrante: number; filas: FilaBonificacion[];
}
export interface DetalleEspecial {
  tipo: TipoEspecial; anio: number;
  regalia: FilaRegalia[] | null; bonificacion: DetalleBonificacion | null;
  fuera: { nombre: string; salida: string }[]; // salieron en el año: se paga en la liquidación (D4)
}

const ANIO = z.coerce.number().int().min(2020, 'Año no válido.').max(2100, 'Año no válido.');
export const calcularEspecialSchema = z.object({
  tipo: z.enum(['regalia', 'bonificacion'], { message: 'Elige la regalía o la bonificación.' }),
  anio: ANIO,
  utilidad: z.coerce.number().min(0, 'La utilidad no puede ser negativa.').max(1e13).nullable().optional().default(null),
  nota: z.string().trim().max(500).optional().default(''),
});
export const ajusteRegaliaSchema = z.object({
  anio: ANIO,
  empleado: z.coerce.number().int().positive(),
  base: z.coerce.number().min(0, 'La base no puede ser negativa.').max(1e10),
  nota: z.string().trim().min(10, 'Explica de dónde sale la base (mínimo 10 letras).').max(500),
});
export const quitarAjusteRegaliaSchema = z.object({ anio: ANIO, empleado: z.coerce.number().int().positive() });
