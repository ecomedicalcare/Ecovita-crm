import { TIPOS_RET_ISR } from './compras-facturas.js';

/**
 * IR-17 (hon-4a1, docs/propuesta-hon4.md P1–P3, aprobadas por Carlos el 17-dic-2026): todas las retenciones de ISR de
 * Compras del mes, no solo las de honorarios, porque la DGII recibe un solo IR-17 por mes. La retención nace al pagar:
 * cuenta en el mes del primer pago de la compra. No hay archivo de carga: se copia en la Oficina Virtual, y las
 * casillas quedan «por confirmar con su contador».
 */
export interface FilaIr17 {
  compra_id: number; numero: string; proveedor: string; rnc: string; ncf: string;
  fecha_pago: string; tipo: string; base: number; retenido: number; honorarios: boolean;
}
export interface ConceptoIr17 { tipo: string; concepto: string; compras: number; base: number; retenido: number }
export interface DatosIr17 { periodo: string; rnc: string; empresa: string; conceptos: ConceptoIr17[]; filas: FilaIr17[]; total: number }

const r2 = (n: number) => Math.round(n * 100) / 100;
const NOMBRE = new Map(TIPOS_RET_ISR);
export const conceptoIr17 = (tipo: string) => NOMBRE.get(tipo) ?? (tipo ? `Tipo ${tipo}` : 'Sin tipo de retención');

/** Agrupa las compras del mes por tipo de retención (01 alquileres, 02 honorarios…), en ese orden. */
export function resumirIr17(filas: FilaIr17[]): { conceptos: ConceptoIr17[]; total: number } {
  const m = new Map<string, ConceptoIr17>();
  for (const f of filas) {
    const c = m.get(f.tipo) ?? { tipo: f.tipo, concepto: conceptoIr17(f.tipo), compras: 0, base: 0, retenido: 0 };
    c.compras += 1; c.base = r2(c.base + f.base); c.retenido = r2(c.retenido + f.retenido);
    m.set(f.tipo, c);
  }
  const conceptos = [...m.values()].sort((a, b) => (a.tipo || '99').localeCompare(b.tipo || '99'));
  return { conceptos, total: r2(conceptos.reduce((s, c) => s + c.retenido, 0)) };
}
