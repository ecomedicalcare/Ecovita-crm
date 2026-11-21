import { ESTADOS_INV, type ArticuloInv, type EstadoInv } from '@ecovita/shared';

/** Formatos del Inventario: cantidades sin ceros de más, dinero RD$ con 2 decimales, cobertura y vencimiento en palabras. */
export const cant = (n: number) => n.toLocaleString('es-DO', { maximumFractionDigits: 2 });
export const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const rdCorto = (n: number) => (Math.abs(n) >= 1_000_000 ? `RD$ ${(n / 1_000_000).toLocaleString('es-DO', { maximumFractionDigits: 1 })} M`
  : Math.abs(n) >= 10_000 ? `RD$ ${(n / 1000).toLocaleString('es-DO', { maximumFractionDigits: 1 })} mil` : rd(n));
export const est = (e: EstadoInv) => ESTADOS_INV[e];
export const TONO: Record<EstadoInv, string> = { sin_registro: '', agotado: 'danger', critico: 'danger', bajo: 'warn', exceso: 'info', ok: 'ok' };
export const ICO_EST: Record<EstadoInv, string> = { sin_registro: 'circle-dashed', agotado: 'package-x', critico: 'triangle-alert', bajo: 'trending-down', exceso: 'arrow-up-to-line', ok: 'circle-check' };
export function cobertura(a: Pick<ArticuloInv, 'cobertura' | 'consumo_dia'>): { t: string; tono: string } {
  if (a.cobertura == null) return { t: 'Sin consumo', tono: '' };
  if (a.cobertura <= 7) return { t: `${a.cobertura} día${a.cobertura === 1 ? '' : 's'}`, tono: 'danger' };
  if (a.cobertura <= 30) return { t: `${a.cobertura} días`, tono: 'warn' };
  return { t: a.cobertura > 365 ? '+1 año' : `${a.cobertura} días`, tono: 'ok' };
}
export function vence(d: number | null): { t: string; tono: string } | null {
  if (d == null) return null;
  if (d < 0) return { t: `Vencido hace ${-d} día${d === -1 ? '' : 's'}`, tono: 'danger' };
  if (d === 0) return { t: 'Vence hoy', tono: 'danger' };
  return { t: `Vence en ${d} día${d === 1 ? '' : 's'}`, tono: d <= 30 ? 'danger' : 'warn' };
}
export const hora = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const err = (e: unknown, def = 'No se pudo completar.') => (e instanceof Error ? e.message : def);
