import type { Certificacion, EstadoPasoCert } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Certificación e-CF (fin-6). */
export const CLAVE = '/api/ecf/certificacion';
export const leer = () => api<Certificacion>(CLAVE, { cache: 'no-store' });
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string }>(`/api/ecf/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/ecf'); return r; };
export const marcar = (f: { paso: string; estado: EstadoPasoCert; nota: string; referencia: string; fecha: string }) => post('cert_paso', f);
export const ambiente = (a: string) => post('cert_ambiente', { ambiente: a });
