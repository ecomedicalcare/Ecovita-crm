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

// pon-5: la tablet con su enlace propio. La llave viaja en una cabecera y nunca en la dirección que ve el servidor.
const LLAVE = 'ecognia.tableta.llave';
/** La del enlace recién abierto (y se quita de la barra) o la que ya guardó esta tableta. */
export function llaveTableta(): string | null {
  const nueva = new URLSearchParams(location.hash.slice(1)).get('k');
  if (nueva) {
    localStorage.setItem(LLAVE, nueva);
    history.replaceState(history.state, '', location.pathname);
  }
  return localStorage.getItem(LLAVE);
}
export const olvidarTableta = () => localStorage.removeItem(LLAVE);
const conLlave = (init: RequestInit = {}): RequestInit => ({ ...init, headers: { 'x-tableta-llave': localStorage.getItem(LLAVE) ?? '' } });
const enviar = <T,>(accion: string, cuerpo: unknown) =>
  api<T>(`/api/ponche-tableta/${accion}`, conLlave({ method: 'POST', body: JSON.stringify(cuerpo) }));
export const CLAVE_TABLETA = '/api/ponche-tableta/datos';
export const datosTableta = () => api<KioscoDatos>(CLAVE_TABLETA, conLlave());
export const estadoTableta = (empleado_id: number, pin: string) => enviar<KioscoEstado>('estado', { empleado_id, pin });
export const marcarTableta = (m: Omit<KioscoMarcar, 'sucursal_id'>) => enviar<{ mensaje: string; repetida: boolean }>('marcar', m);
