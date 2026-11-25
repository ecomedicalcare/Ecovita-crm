import type { CertificadoEcf, EstadoEcf, VerificacionEcf } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Asistente de Facturación electrónica (fin-5b). */
export const CLAVE = '/api/ecf/estado';
export const estado = () => api<EstadoEcf>(CLAVE, { cache: 'no-store' });
const post = <T,>(a: string, b: unknown = {}) => api<T>(`/api/ecf/${a}`, { method: 'POST', body: JSON.stringify(b) });
export function subirCertificado(archivo: File, clave: string) {
  const f = new FormData(); f.append('archivo', archivo); f.append('clave', clave);
  return api<{ mensaje: string; certificado: CertificadoEcf }>('/api/ecf/certificado', { method: 'POST', body: f });
}
export const claveApi = (clave: string) => post<{ mensaje: string }>('clave_api', { clave });
export const quitar = (que: 'certificado' | 'clave_api') => post<{ mensaje: string }>('quitar', { que });
export const verificar = () => post<VerificacionEcf>('verificar');
export const activar = (on: boolean) => post<{ mensaje: string }>(on ? 'activar' : 'desactivar');
