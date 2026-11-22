import type { ItemCat } from '@ecovita/shared';

/** Formatos y estados de Ítems (itMoney, itNum y el nivel de stock de item.js). */
export const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (n: number) => n.toLocaleString('es-DO', { maximumFractionDigits: 2 });
export const err = (e: unknown, def = 'No se pudo completar.') => (e instanceof Error ? e.message : def);
export type NivelStock = 'ok' | 'bajo' | 'agotado';
export const NIVEL: Record<NivelStock, { l: string; c: string; tono: string }> = {
  ok: { l: 'Bien', c: '#059669', tono: 'ok' }, bajo: { l: 'Bajo mínimo', c: '#d97706', tono: 'warn' }, agotado: { l: 'Agotado', c: '#dc2626', tono: 'danger' },
};
export const nivel = (it: Pick<ItemCat, 'stock_actual' | 'stock_minimo'>): NivelStock => (it.stock_actual <= 0 ? 'agotado' : it.stock_actual <= it.stock_minimo ? 'bajo' : 'ok');
export const conStock = (it: Pick<ItemCat, 'tipo_item' | 'inventariable'>) => it.tipo_item === 'producto' && it.inventariable;
export const margen = (precio: number, costo: number) => (precio > 0 && costo > 0 ? Math.round(((precio - costo) * 100) / precio) : null);
export const hace = (iso: string | null) => {
  if (!iso) return '';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `hace ${d} día${d === 1 ? '' : 's'}` : new Date(iso).toLocaleDateString('es-DO');
};
