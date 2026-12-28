import type { DatosDash, PerfilDash, RangoRep } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Filtros del panel de Inicio y la clave de su consulta. Sin React: la precarga del registro (LAT-008) lo importa solo. */
export interface FiltroPanel { rango: RangoRep; desde: string; hasta: string; vista: PerfilDash | ''; /** '0' = «Todas» en el panel del médico (la API solo lo oye del superadmin). */ mios?: '' | '0' }
export const FILTRO_PANEL0: FiltroPanel = { rango: 'mes', desde: '', hasta: '', vista: '' };
export const FRESCO_PANEL_MS = 30_000;

export function clavePanel(f: FiltroPanel) {
  const qs = new URLSearchParams({ rango: f.rango });
  if (f.rango === 'custom') { qs.set('desde', f.desde); qs.set('hasta', f.hasta); }
  if (f.vista) qs.set('vista', f.vista);
  if (f.mios === '0') qs.set('mios', '0');
  return `/api/dashboard/datos?${qs}`;
}
export const traerPanel = (clave: string) => api<DatosDash>(clave, { cache: 'no-store' });
