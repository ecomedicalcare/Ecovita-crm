import type { EstudioCobrado } from './honorarios-simular.js';

/**
 * Qué partes entran en la liquidación de un mes (hon-3a, L2 y L3):
 * - las del mes que no estén ya en otra liquidación;
 * - de un mes anterior **que ya se liquidó**: la que no entró (llegó tarde) o la que cambió de monto (por ejemplo, una
 *   glosa después del pago de la ARS), por la diferencia. Entran como ajuste y no cuentan para el mínimo. Las de un mes
 *   sin liquidar se quedan para la liquidación de ese mes.
 * El estudio que ya se contó en otra liquidación no vuelve a contar para el escalonado ni el fijo, y de sus insumos solo
 * se descuenta lo que faltó.
 */
export interface Liquidada { parte: string; clave: string; base: number; insumos: number }

export function armarPartesMes<T extends EstudioCobrado>(mes: string, partes: T[], liquidadas: Liquidada[], mesesLiquidados: Set<string>): T[] {
  const base = new Map<string, number>(), ins = new Map<string, number>(), claves = new Set<string>();
  for (const l of liquidadas) {
    base.set(l.parte, (base.get(l.parte) ?? 0) + l.base);
    ins.set(l.clave, (ins.get(l.clave) ?? 0) + l.insumos);
    if (l.base > 0) claves.add(l.clave);
  }
  const salida: T[] = [];
  for (const p of partes) {
    const m = p.fecha.slice(0, 7), previa = base.get(p.id);
    let x: T | null = null;
    if (m === mes) x = previa === undefined ? p : null;
    else if (m < mes && mesesLiquidados.has(m)) {
      if (previa === undefined) x = { ...p, ajuste: true };
      else if (Math.abs(p.base - previa) >= 0.01) x = { ...p, base: Math.round((p.base - previa) * 100) / 100, cantidad: 0, insumos: 0, ajuste: true };
    }
    if (!x) continue;
    const k = x.clave ?? x.id;
    if (claves.has(k)) x = { ...x, contado: true, insumos: Math.max(0, (x.insumos ?? 0) - (ins.get(k) ?? 0)) };
    salida.push(x);
  }
  return salida;
}
