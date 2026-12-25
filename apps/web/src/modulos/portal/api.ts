import type { EntradaPortal, SesionPortal } from '@ecovita/shared';
import { api } from '@/lib/api';

/**
 * Portal del paciente (qr-2b). La sesión firmada vive en sessionStorage (se borra al cerrar la pestaña) para volver al
 * portal después de abrir un documento; nunca se guarda la clave ni datos del paciente.
 */
const CLAVE = 'ecognia.portal';

export const sesionGuardada = () => {
  try { return sessionStorage.getItem(CLAVE) ?? ''; } catch { return ''; }
};
export const guardarSesion = (s: string) => {
  try { if (s) sessionStorage.setItem(CLAVE, s); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
};

export const entrar = (e: EntradaPortal) => api<SesionPortal>('/api/publico/portal', { method: 'POST', body: JSON.stringify(e) });
export const leer = (sesion: string) => api<SesionPortal>('/api/publico/portal', { method: 'POST', body: JSON.stringify({ sesion }) });
