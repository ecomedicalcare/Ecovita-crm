import type { EmpresaSesion } from '@ecovita/shared';
import { api, tokens } from '@/lib/api';

/**
 * El paso «Seleccionar empresa» se pide una vez por inicio de sesión (como Kontab): se recuerda la familia de la sesión
 * (cambia con cada login; las pestañas de la misma sesión la comparten). Sin almacenamiento, se vuelve a pedir.
 */
const CLAVE = 'eco-empresa';
export function empresaElegida(): boolean {
  try { return localStorage.getItem(CLAVE) === tokens.familia(); } catch { return false; }
}
export function marcarEmpresa() {
  try { localStorage.setItem(CLAVE, tokens.familia()); } catch { /* modo privado: se pedirá de nuevo */ }
}
export const estadoEmpresa = () => api<{ empresa: EmpresaSesion | null; puedeCrear: boolean }>('/api/empresa/estado', { cache: 'no-store' });
export const padronEmpresa = (rnc: string) => api<{ encontrado: { rnc: string; nombre: string; nombre_comercial: string; regimen: string } | null }>(`/api/empresa/padron?rnc=${encodeURIComponent(rnc)}`, { cache: 'no-store' });
export const crearEmpresa = (d: Record<string, string>) => api<{ mensaje: string; empresa: EmpresaSesion }>('/api/empresa/crear', { method: 'POST', body: JSON.stringify(d) });
