import type { IdentidadEco } from '@ecovita/shared';
import { api } from '@/lib/api';
import { leerConsulta, useConsulta } from '@/lib/consulta';

/**
 * eco-9 · El nombre y la voz que se eligieron en Configuraciones. El nombre se recuerda en el equipo (no es un dato de nadie)
 * para que el botón no diga «Eco» un instante antes de llegar la respuesta.
 */
export const CLAVE_IDENTIDAD = '/api/eco/identidad';
const LLAVE = 'eco-nombre';
export const pedirIdentidad = () => api<IdentidadEco>(CLAVE_IDENTIDAD);

function ultimo(): string {
  try { return localStorage.getItem(LLAVE) || 'Eco'; } catch { return 'Eco'; }
}
export function nombreEco(): string {
  const n = leerConsulta<IdentidadEco>(CLAVE_IDENTIDAD)?.nombre;
  if (!n) return ultimo();
  try { if (n !== localStorage.getItem(LLAVE)) localStorage.setItem(LLAVE, n); } catch { /* sin almacenamiento: no se recuerda */ }
  return n;
}
export function useNombreEco(): string {
  useConsulta(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 });
  return nombreEco();
}
