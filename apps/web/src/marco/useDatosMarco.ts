import { createContext, useContext } from 'react';
import type { DatosMarco } from '@ecovita/shared';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';

/**
 * Marca de la clínica, contadores del menú y foto (GET /api/marco). En el CRM se calculan en cada carga de página con
 * caché de 5 minutos; aquí la página no se recarga, así que se vuelven a pedir cada 5 minutos.
 */
const CADA_MS = 5 * 60 * 1000;

export function useDatosMarco(): DatosMarco | null {
  // Sin datos (error): la barra usa los valores por defecto y no muestra contadores
  return useConsulta('/api/marco', () => api<DatosMarco>('/api/marco'), { frescoMs: CADA_MS, cadaMs: CADA_MS }).datos ?? null;
}

/** Los datos del marco se piden una sola vez (en <Marco>) y los comparten la barra, el header y el pie. */
export const DatosMarcoCtx = createContext<DatosMarco | null>(null);
export const useMarco = () => useContext(DatosMarcoCtx);
