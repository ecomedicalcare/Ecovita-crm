import { ESTADOS_INV, type ArticuloInv, type EstadoInv } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';

/** Formatos del Inventario: cantidades sin ceros de más, dinero RD$ con 2 decimales, cobertura y vencimiento en palabras. */
export const cant = (n: number) => n.toLocaleString('es-DO', { maximumFractionDigits: 2 });
export const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const rdCorto = (n: number) => (Math.abs(n) >= 1_000_000 ? `RD$ ${(n / 1_000_000).toLocaleString('es-DO', { maximumFractionDigits: 1 })} M`
  : Math.abs(n) >= 10_000 ? `RD$ ${(n / 1000).toLocaleString('es-DO', { maximumFractionDigits: 1 })} mil` : rd(n));
export const est = (e: EstadoInv) => ESTADOS_INV[e];
/** Tono del kit para cada estado de existencia (Insignia, CajaIcono, texto). */
export const TONO: Record<EstadoInv, Tono> = { sin_registro: 'neutro', agotado: 'peligro', critico: 'peligro', bajo: 'aviso', exceso: 'info', ok: 'ok' };
export const ICO_EST: Record<EstadoInv, string> = { sin_registro: 'circle-dashed', agotado: 'package-x', critico: 'triangle-alert', bajo: 'trending-down', exceso: 'arrow-up-to-line', ok: 'circle-check' };
export function cobertura(a: Pick<ArticuloInv, 'cobertura' | 'consumo_dia'>): { t: string; tono: Tono } {
  if (a.cobertura == null) return { t: 'Sin consumo', tono: 'neutro' };
  if (a.cobertura <= 7) return { t: `${a.cobertura} día${a.cobertura === 1 ? '' : 's'}`, tono: 'peligro' };
  if (a.cobertura <= 30) return { t: `${a.cobertura} días`, tono: 'aviso' };
  return { t: a.cobertura > 365 ? '+1 año' : `${a.cobertura} días`, tono: 'ok' };
}
export function vence(d: number | null): { t: string; tono: Tono } | null {
  if (d == null) return null;
  if (d < 0) return { t: `Vencido hace ${-d} día${d === -1 ? '' : 's'}`, tono: 'peligro' };
  if (d === 0) return { t: 'Vence hoy', tono: 'peligro' };
  return { t: `Vence en ${d} día${d === 1 ? '' : 's'}`, tono: d <= 30 ? 'peligro' : 'aviso' };
}
export const hora = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const err = (e: unknown, def = 'No se pudo completar.') => (e instanceof Error ? e.message : def);
/** Tono del kit para el tono que da shared (estados de las órdenes de compra): ok, warn, danger, info. */
const TONO_SH: Record<string, Tono> = { ok: 'ok', warn: 'aviso', danger: 'peligro', info: 'info' };
export const tonoDe = (t?: string | null): Tono => TONO_SH[t ?? ''] ?? 'neutro';
