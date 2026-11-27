import type { DatosRep, ExcelRep, RangoRep } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Reportes (rep-1): datos de la pantalla, los del Excel (quedan en la bitácora) y el registro del PDF. */
export interface FiltroRep { rango: RangoRep; desde: string; hasta: string }
const qs = (f: FiltroRep) => new URLSearchParams(f.rango === 'custom' ? { rango: f.rango, desde: f.desde, hasta: f.hasta } : { rango: f.rango }).toString();
export const claveDatos = (f: FiltroRep) => `/api/reportes/datos?${qs(f)}`;
export const datos = (clave: string) => api<DatosRep>(clave, { cache: 'no-store' });
export const excel = (f: FiltroRep) => api<ExcelRep>(`/api/reportes/excel?${qs(f)}`, { cache: 'no-store' });
export const pdfLog = (etiqueta: string) => api<{ ok: true }>('/api/reportes/pdf', { method: 'POST', body: JSON.stringify({ etiqueta }) });
