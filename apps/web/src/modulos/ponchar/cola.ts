import type { MarcarEntrada } from '@ecovita/shared';
import { esSinInternet } from './sinInternet';
import { enviarMarca } from './api';

/**
 * Marcas sin internet (pon-2a, D9): se guardan en este teléfono con su hora y se mandan solas al volver la conexión. La
 * API las acepta hasta 72 horas después y quedan para que RR. HH. las revise. La foto no se guarda sin conexión.
 */
const COLA = 'ecognia.ponche.cola';
export const enCola = (): MarcarEntrada[] => { try { return JSON.parse(localStorage.getItem(COLA) ?? '[]') as MarcarEntrada[]; } catch { return []; } };
const guardar = (c: MarcarEntrada[]) => (c.length ? localStorage.setItem(COLA, JSON.stringify(c)) : localStorage.removeItem(COLA));

export function ponerEnCola(m: MarcarEntrada) {
  guardar([...enCola(), { ...m, foto: null, fuera_linea: true, hora_equipo: new Date().toISOString() }]);
}

/** Manda lo pendiente en orden. Lo que la API rechaza se quita (el mensaje vuelve para mostrarlo); un corte de red lo deja. */
export async function enviarCola(): Promise<{ enviadas: number; rechazos: string[] }> {
  const rechazos: string[] = [];
  let enviadas = 0;
  for (const m of enCola()) {
    try { await enviarMarca(m); enviadas++; }
    catch (e) {
      if (esSinInternet(e)) break;
      rechazos.push((e as Error).message);
    }
    guardar(enCola().slice(1));
  }
  return { enviadas, rechazos };
}
