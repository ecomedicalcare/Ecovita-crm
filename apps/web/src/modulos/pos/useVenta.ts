import { useMemo, useRef, useState } from 'react';
import { calcularTotales, type LineaVenta } from '@ecovita/shared';
import { toast } from '@/kit';
import type { ItemPos, LineaPos } from './api';

/**
 * Estado de la venta del POS: las líneas (tocar el mismo servicio suma una unidad), su cálculo con la misma regla de
 * Ventas y la API (packages/shared/src/ventas.ts) y quitar con «Deshacer».
 */
type Imp = { id: number; tasa: number };
export function useVenta(impuestos: Imp[]) {
  const [lineas, setLineas] = useState<LineaPos[]>([]), sec = useRef(0);
  const aVenta = (l: LineaPos): LineaVenta => ({ item_id: l.item.id, descripcion: l.item.nombre, cantidad: l.cantidad, precio: l.precio, descuento_pct: l.descuento_pct,
    impuesto_id: impuestos.find((x) => x.tasa === l.item.itbis)?.id ?? null, impuesto_tasa: l.item.itbis });
  const { totales, porClave } = useMemo(() => {
    const r = calcularTotales(lineas.map(aVenta));
    return { totales: r.totales, porClave: new Map(lineas.map((l, i) => [l.k, r.lineas[i]!.total])) };
  }, [lineas, impuestos]); // eslint-disable-line react-hooks/exhaustive-deps
  const enRecibo = useMemo(() => { const m = new Map<number, number>(); for (const l of lineas) m.set(l.item.id, (m.get(l.item.id) ?? 0) + l.cantidad); return m; }, [lineas]);

  const agregar = (it: ItemPos, cantidad = 1, precio = it.precio) => setLineas((ls) => {
    const ya = ls.find((l) => l.item.id === it.id && l.precio === precio);
    if (ya) return ls.map((l) => (l === ya ? { ...l, cantidad: Math.round((l.cantidad + cantidad) * 100) / 100 } : l));
    return [...ls, { k: `l${++sec.current}`, item: it, cantidad, precio, descuento_pct: 0 }];
  });
  const poner = (k: string, c: Partial<LineaPos>) => setLineas((ls) => ls.map((l) => (l.k === k ? { ...l, ...c } : l)));
  const quitar = (k: string) => {
    const i = lineas.findIndex((l) => l.k === k), l = lineas[i];
    if (!l) return;
    setLineas((ls) => ls.filter((x) => x.k !== k));
    toast('info', `Quitaste ${l.item.nombre}.`, { accion: { txt: 'Deshacer', fn: () => setLineas((a) => (a.some((x) => x.k === k) ? a : [...a.slice(0, i), l, ...a.slice(i)])) } });
  };
  const limpiar = () => setLineas([]);
  /** pos-2: descuento % a toda la venta (cada línea lo lleva, como en la factura de Ventas). */
  const descuento = (pct: number) => setLineas((ls) => ls.map((l) => ({ ...l, descuento_pct: Math.min(100, Math.max(0, pct)) })));
  /** pos-2: retomar una venta apartada (las claves se renuevan para que las líneas vuelvan a entrar animadas). */
  const cargar = (ls: LineaPos[]) => setLineas(ls.map((l) => ({ ...l, k: `l${++sec.current}` })));
  return { lineas, totales, enRecibo, totalDe: (k: string) => porClave.get(k) ?? 0, agregar, poner, quitar, limpiar, descuento, cargar, lineasVenta: () => lineas.map(aVenta) };
}
