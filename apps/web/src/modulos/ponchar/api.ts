import type { AjusteEntrada, MarcarEntrada, MiPonche, PonerPin } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Ponchar (pon-2a): la llave de este teléfono, lo de hoy y las llamadas. La llave es un número al azar que se guarda solo
 * en este navegador; la API guarda su huella (SHA-256), nunca la llave, y cada persona marca con un solo teléfono (D4).
 */
const LLAVE = 'ecognia.ponche.llave';
export function llaveDispositivo(): string {
  let k = localStorage.getItem(LLAVE);
  if (!k) {
    const b = crypto.getRandomValues(new Uint8Array(32));
    k = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem(LLAVE, k);
  }
  return k;
}
/** Un nombre legible del teléfono para que RR. HH. lo reconozca al aprobarlo. */
export const nombreDispositivo = () => {
  const ua = navigator.userAgent;
  const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Otro';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'navegador';
  return `${so} · ${nav}`;
};

export const CLAVE_MIO = '/api/ponchar/mio';
export const mio = () => api<MiPonche>(CLAVE_MIO, { headers: { 'X-Ponche-Dispositivo': llaveDispositivo() } });

type Respuesta = { mensaje: string; repetida?: boolean };
async function escribir(accion: string, cuerpo: unknown): Promise<Respuesta> {
  const r = await api<Respuesta>(`/api/ponchar/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/ponchar/'); invalidar('/api/ponche/');
  return r;
}
export const enviarMarca = (m: MarcarEntrada) => escribir('marcar', m);
export const pedirCorreccion = (a: AjusteEntrada) => escribir('ajuste', a);
export const ponerPin = (p: PonerPin) => escribir('pin', p);
