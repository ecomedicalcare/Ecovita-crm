import type { ReporteCtb } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';

/** Llamadas de Contabilidad › Reportes (fin-8b2). */
export const claveRep = (r: ReporteCtb, f: Record<string, string>) => `/api/contabilidad/rep_${r}?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`;
export const reporte = <T>(k: string) => api<T>(k, { cache: 'no-store' });
export async function bajarCsv(r: ReporteCtb, f: Record<string, string>) {
  const b = await apiBlob(`/api/contabilidad/reporte_csv?${new URLSearchParams({ r, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) })}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `${r}-${f.hasta ?? ''}.csv`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Rangos rápidos (fecha de Santo Domingo). */
export function rangoRapido(k: string): [string, string] {
  const h = new Date(Date.now() - 4 * 3600_000), y = h.getUTCFullYear(), m = h.getUTCMonth();
  if (k === 'mes_pasado') return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))];
  if (k === 'anio') return [`${y}-01-01`, iso(h)];
  if (k === 'anio_pasado') return [`${y - 1}-01-01`, `${y - 1}-12-31`];
  return [iso(new Date(Date.UTC(y, m, 1))), iso(h)];
}
export const pct = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null);
export const mesTxt = (m: string) => new Date(`${m}-15T12:00`).toLocaleDateString('es-DO', { month: 'short', year: 'numeric' });
