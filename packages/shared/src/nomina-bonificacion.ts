/**
 * Bonificación o participación en los beneficios (nom-7, D5–D6 de docs/propuesta-nom-regalia.md, Carlos 15-dic-2026).
 * Puro. El 10 % de la utilidad neta del año fiscal se reparte en proporción al salario y a los días trabajados; nadie
 * recibe más de su tope (45 días de salario con menos de 3 años, 60 con 3 o más; CT art. 223) y lo que sobra del tope
 * no se reparte. ◐ El tope de quien no trabajó todo el año se toma en proporción a sus días (CT art. 225).
 * Paga ISR y el 0,5 % del INFOTEP del empleado; no cotiza a la TSS.
 */
import { isrAnual, type TramoIsr } from './nomina.js';
import type { Recibo } from './nomina-calculo.js';
import { pesosRD } from './nomina-regalia.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const dia = (f: string) => Date.parse(`${f}T12:00:00Z`) / 86_400_000;

/** Días calendario trabajados en el año (incluye el de entrada y el de salida). */
export function diasEnAnio(anio: number, ingreso: string, salida: string | null): number {
  const ini = ingreso > `${anio}-01-01` ? ingreso : `${anio}-01-01`;
  const fin = salida && salida < `${anio}-12-31` ? salida : `${anio}-12-31`;
  return ini > fin ? 0 : Math.round(dia(fin) - dia(ini)) + 1;
}
export const diasDelAnio = (anio: number) => ((anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0 ? 366 : 365);

/** Años cumplidos de servicio a una fecha. */
export function aniosServicio(ingreso: string, fecha: string): number {
  let n = Number(fecha.slice(0, 4)) - Number(ingreso.slice(0, 4));
  if (fecha.slice(5) < ingreso.slice(5)) n--;
  return Math.max(0, n);
}

export interface ParamsBonificacion { pct: number; diasMenos3: number; dias3Mas: number; divisor: number }
export interface EmpleadoBonificacion { empleadoId: number; nombre: string; salario: number; ingreso: string; salida: string | null }
export interface RepartoFila { empleadoId: number; nombre: string; salario: number; dias: number; anios: number; topeDias: number; parte: number; tope: number; monto: number }

/** D6: el fondo (pct de la utilidad) en proporción a salario × días, cada uno hasta su tope. */
export function repartirBonificacion(anio: number, utilidad: number, emps: readonly EmpleadoBonificacion[], p: ParamsBonificacion) {
  const fondo = r2((Math.max(0, utilidad) * p.pct) / 100), total = diasDelAnio(anio), cierre = `${anio}-12-31`;
  const base = emps.map((e) => ({ e, dias: diasEnAnio(anio, e.ingreso, e.salida) })).filter((x) => x.dias > 0 && x.e.salario > 0);
  const pesoTotal = base.reduce((s, x) => s + x.e.salario * x.dias, 0);
  const filas: RepartoFila[] = base.map(({ e, dias }) => {
    const anios = aniosServicio(e.ingreso, cierre), topeDias = anios >= 3 ? p.dias3Mas : p.diasMenos3;
    const parte = pesoTotal ? r2((fondo * e.salario * dias) / pesoTotal) : 0;
    const tope = r2((e.salario / p.divisor) * topeDias * Math.min(1, dias / total));
    return { empleadoId: e.empleadoId, nombre: e.nombre, salario: e.salario, dias, anios, topeDias, parte, tope, monto: Math.min(parte, tope) };
  });
  const repartido = r2(filas.reduce((s, f) => s + f.monto, 0));
  return { fondo, filas, repartido, sobrante: r2(fondo - repartido) };
}

/** ISR de la bonificación: lo que sube el impuesto anual al sumarla al gravable del año (◐ salario − TSS, × 12). */
export function isrBonificacion(monto: number, salarioMensual: number, tssPct: number, escala: readonly TramoIsr[]): number {
  const anual = Math.max(0, r2(salarioMensual * (1 - tssPct / 100) * 12));
  return Math.max(0, r2(isrAnual(anual + monto, escala) - isrAnual(anual, escala)));
}

/** El recibo de la bonificación: el ingreso, el ISR y el INFOTEP del empleado; sin TSS ni otros descuentos. */
export function reciboBonificacion(f: RepartoFila, isr: number, infotepPct: number): Recibo {
  const infotep = r2((f.monto * infotepPct) / 100);
  const explica = `Parte de ${pesosRD(f.parte)} (proporción de salario × ${f.dias} días)${f.monto < f.parte ? `; tope de ${f.topeDias} días de salario: ${pesosRD(f.tope)}` : ''}. CT art. 223.`;
  const lineas: Recibo['lineas'] = [
    { clave: 'bonificacion', nombre: 'Bonificación', tipo: 'ingreso', monto: f.monto, explica },
    { clave: 'isr', nombre: 'ISR', tipo: 'descuento', monto: isr, explica: 'Diferencia del ISR anual al sumar la bonificación al gravable del año.' },
    { clave: 'infotep_bonificacion', nombre: 'INFOTEP (bonificación)', tipo: 'descuento', monto: infotep, explica: `${infotepPct} % de la bonificación (Ley 116-80).` },
  ].filter((l) => l.monto > 0) as Recibo['lineas'];
  const descuentos = r2(isr + infotep);
  return {
    lineas, bruto: f.monto, cotizable: 0, gravable: f.monto, descuentos, neto: r2(f.monto - descuentos), dias: null,
    retenido: { afp: 0, sfs: 0, dependientes: 0, isr, afpEmpleador: 0, sfsEmpleador: 0, srl: 0 },
    costo: { afp: 0, sfs: 0, srl: 0, infotep: 0, total: 0 },
    avisos: f.monto < f.parte ? [{ clave: 'tope_bonificacion', texto: `${f.nombre} llega a su tope de ${f.topeDias} días.`, bloquea: false }] : [],
    cuotasCobradas: [], cuotasCorridas: [], aplicadas: [],
  };
}
