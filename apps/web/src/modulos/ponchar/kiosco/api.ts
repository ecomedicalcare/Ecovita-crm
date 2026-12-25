import type { KioscoDatos, KioscoEstado, KioscoMarcar } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Kiosco de ponche (pon-2b): la tableta de recepción. La sede del kiosco se guarda solo en esta tableta. */
export const CLAVE_KIOSCO = '/api/kiosco-ponche/datos';
export const datosKiosco = () => api<KioscoDatos>(CLAVE_KIOSCO);
export const estadoKiosco = (empleado_id: number, pin: string) =>
  api<KioscoEstado>('/api/kiosco-ponche/estado', { method: 'POST', body: JSON.stringify({ empleado_id, pin }) });
export async function marcarKiosco(m: KioscoMarcar) {
  const r = await api<{ mensaje: string; repetida: boolean }>('/api/kiosco-ponche/marcar', { method: 'POST', body: JSON.stringify(m) });
  invalidar('/api/ponche/');
  return r;
}

const SEDE = 'ecognia.kiosco.sede';
export const sedeGuardada = () => Number(localStorage.getItem(SEDE)) || null;
export const guardarSede = (id: number | null) => (id ? localStorage.setItem(SEDE, String(id)) : localStorage.removeItem(SEDE));
