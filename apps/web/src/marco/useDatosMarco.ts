import { createContext, useContext } from 'react';
import type { DatosMarco } from '@ecovita/shared';
import { api } from '@/lib/api';
import { precargar, useConsulta } from '@/lib/consulta';

/**
 * Marca de la clínica, contadores del menú y foto (GET /api/marco). En el CRM se calculan en cada carga de página con
 * caché de 5 minutos; aquí la página no se recarga, así que se vuelven a pedir cada 5 minutos.
 */
const CADA_MS = 5 * 60 * 1000;

const pedirMarco = () => api<DatosMarco>('/api/marco');

export function useDatosMarco(): DatosMarco | null {
  // Sin datos (error): la barra usa los valores por defecto y no muestra contadores
  return useConsulta('/api/marco', pedirMarco, { frescoMs: CADA_MS, cadaMs: CADA_MS }).datos ?? null;
}

/** Lo pide el arranque apenas hay sesión, en paralelo con la descarga de la pantalla (marco/arranque.ts). */
export const precargarMarco = () => precargar('/api/marco', pedirMarco, CADA_MS);

/** Los datos del marco se piden una sola vez (en <Marco>) y los comparten la barra y el header. */
export const DatosMarcoCtx = createContext<DatosMarco | null>(null);
export const useMarco = () => useContext(DatosMarcoCtx);
