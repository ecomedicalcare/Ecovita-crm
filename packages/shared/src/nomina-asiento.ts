/**
 * Asiento de la quincena (nom-4, D1 aprobado por Carlos el 14-dic-2026): al aprobar se registra lo que se debe; el pago
 * después solo mueve el banco o la caja. Puro: la API pone las cuentas de la configuración. Cuadra al centavo porque
 * bruto − descuentos = neto en cada recibo y el costo del empleador entra igual al Debe y al Haber.
 */
import type { Recibo } from './nomina-calculo.js';

/** Rol de cada línea; la API lo traduce a la cuenta `nom_cuenta_<rol>_id`. */
export type CuentaNomina =
  | 'sueldos' | 'aportes' | 'infotep_gasto' | 'regalia' | 'bonificacion' | 'prestaciones' // Debe: gastos de personal (nom-7 y nom-8)
  | 'tss' | 'isr' | 'infotep' | 'cxc_empleados' | 'otros' | 'por_pagar'; // Haber: lo que se debe

export interface LineaAsientoNomina { cuenta: CuentaNomina; debe: number; haber: number; desc: string }

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const suma = (rs: readonly Recibo[], f: (r: Recibo) => number) => r2(rs.reduce((s, r) => s + f(r), 0));
const lineas = (r: Recibo, clave: string) => r.lineas.filter((l) => l.tipo === 'descuento' && l.clave === clave).reduce((s, l) => s + l.monto, 0);

const GASTO: Partial<Record<CuentaNomina, string>> = { sueldos: 'Sueldos y demás ingresos de la quincena', regalia: 'Regalía pascual', bonificacion: 'Bonificación (participación en los beneficios)', prestaciones: 'Preaviso, cesantía y lo pactado' };
const ingresos = (r: Recibo, claves: readonly string[]) => r.lineas.filter((l) => l.tipo === 'ingreso' && claves.includes(l.clave)).reduce((s, l) => s + l.monto, 0);
const PRESTACIONES = ['preaviso', 'cesantia', 'pactado'];

/**
 * `gasto`: la cuenta del Debe de lo devengado (sueldos; en las corridas especiales, regalía o bonificación). La
 * liquidación (nom-8, D8) reparte: la regalía a su gasto, el preaviso, la cesantía y lo pactado a prestaciones, y lo demás a sueldos.
 */
export function asientoQuincena(recibos: readonly Recibo[], gasto: 'sueldos' | 'regalia' | 'bonificacion' | 'liquidacion' = 'sueldos'): LineaAsientoNomina[] {
  const liq = gasto === 'liquidacion';
  const reg = liq ? suma(recibos, (r) => ingresos(r, ['regalia'])) : 0, pre = liq ? suma(recibos, (r) => ingresos(r, PRESTACIONES)) : 0;
  const principal = liq ? 'sueldos' : gasto;
  const partes: [CuentaNomina, number, string][] = [
    [principal, r2(suma(recibos, (r) => r.bruto) - reg - pre), liq ? 'Salario pendiente y vacaciones de la liquidación' : GASTO[gasto]!],
    ['regalia', reg, 'Regalía proporcional de la liquidación'],
    ['prestaciones', pre, GASTO.prestaciones!],
    ['aportes', suma(recibos, (r) => r.costo.afp + r.costo.sfs + r.costo.srl), 'Aportes del empleador a la TSS (AFP, SFS y SRL)'],
    ['infotep_gasto', suma(recibos, (r) => r.costo.infotep), 'INFOTEP del empleador (1 %)'],
    ['tss', -suma(recibos, (r) => r.retenido.afp + r.retenido.sfs + r.retenido.dependientes + r.costo.afp + r.costo.sfs + r.costo.srl), 'TSS por pagar'],
    ['isr', -suma(recibos, (r) => r.retenido.isr), 'ISR retenido a los empleados (IR-3)'],
    ['infotep', -suma(recibos, (r) => r.costo.infotep + lineas(r, 'infotep_bonificacion')), 'INFOTEP por pagar'],
    ['cxc_empleados', -suma(recibos, (r) => lineas(r, 'cuota_prestamo')), 'Cuotas de préstamos y avances cobradas'],
    ['otros', -suma(recibos, (r) => lineas(r, 'novedad')), 'Otros descuentos a empleados por pagar'],
    ['por_pagar', -suma(recibos, (r) => r.neto), gasto === 'sueldos' ? 'Neto de la quincena por pagar' : liq ? 'Neto de la liquidación por pagar' : 'Neto por pagar'],
  ];
  // Un monto negativo (p. ej. el ISR devuelto en el ajuste del mes) pasa al otro lado
  return partes.filter(([, m]) => Math.abs(m) >= 0.005).map(([cuenta, m, desc]) => ({ cuenta, debe: m > 0 ? m : 0, haber: m < 0 ? -m : 0, desc }));
}

/**
 * Referencia contable de una corrida: la misma en el asiento al aprobar y en cada pago (FIN-7, Carlos 15-dic-2026), así la
 * regalía, la bonificación y la quincena del mismo día no se confunden.
 */
export const refCorrida = (r: { id: number; tipo: string; quincena: string; anio: number | null }) =>
  r.tipo === 'quincena' ? `nomina:${r.quincena}` : r.tipo === 'liquidacion' ? `nomina:liquidacion:${r.id}` : `nomina:${r.tipo}:${r.anio}`;
