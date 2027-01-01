import { err } from '../comun';
import { MARCA } from '../../eco/tapar';

/**
 * Plan de mejoras de la IA, ronda 2 · Piezas de la respuesta por partes: leer los eventos de OpenAI y Gemini, calcular el gasto
 * cuando la persona la para y soltar el texto sin partir una marca («[nombre 1]»), que hay que cambiar por el dato real.
 */
export interface Oyente { texto: (t: string) => void; /** Está buscando en internet: lo dicho antes sobra. */ busca: () => void; senal: AbortSignal }

/** Los objetos JSON de un text/event-stream, aunque lleguen partidos. */
export async function* eventos<T>(cuerpo: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const d = new TextDecoder();
  let resto = '';
  const leer = (l: string): T[] => {
    const v = /^data:\s*(.*)$/.exec(l.trim())?.[1];
    if (!v || v === '[DONE]') return [];
    try { return [JSON.parse(v) as T]; } catch { return []; }
  };
  for await (const p of cuerpo as unknown as AsyncIterable<Uint8Array>) {
    const ls = (resto + d.decode(p, { stream: true })).split(/\r?\n/);
    resto = ls.pop() ?? '';
    for (const l of ls) yield* leer(l);
  }
  yield* leer(resto);
}

/** Al pararla, el proveedor cobra lo que alcanzó a escribir y pensar, pero ya no lo dice: se calcula de más, por lo escrito o
 *  por el tiempo que llevaba (ninguna pasa de unas 100 fichas por segundo), lo que sea mayor. */
export const salidaParada = (letras: number, max: number, ms: number) => Math.min(max, Math.max(Math.ceil(letras / 2.5) + 1500, Math.ceil(ms / 10)));
export const entradaDe = (x: { system: string; turnos: { texto: string }[] }) => Math.ceil((x.system.length + x.turnos.reduce((n, t) => n + t.texto.length, 0)) / 2.5);

/** Si se cortó a medias, lo que ya se vio no se repite con la otra IA: se dice que falló. */
export const cortada = () => err('La respuesta se cortó a medias. Inténtalo de nuevo.', 502, 'ia_error');

/** Guarda el final si puede ser el comienzo de una marca y suelta lo demás con los datos reales. */
export function soltador(devolver: (t: string) => string, mandar: (t: string) => void) {
  let cola = '';
  const soltar = (t: string) => { if (t) mandar(devolver(t)); };
  return {
    texto: (t: string) => {
      cola += t;
      const i = cola.lastIndexOf('['), espera = i >= 0 && !cola.includes(']', i) && cola.length - i < 24;
      soltar(espera ? cola.slice(0, i) : cola);
      cola = espera ? cola.slice(i) : '';
    },
    vaciar: () => { cola = ''; },
    fin: () => { soltar(cola); cola = ''; },
  };
}
/** Una marca que quedó a medias al parar no se guarda: ni la de un dato tapado, ni un campo «[[medida: …», ni una fuente «[F1». */
export const sinMarcaPartida = (x: string) => { const t = x.replace(/\[\[[^\]]*\]?$/, '').replace(/\[F?\d*$/, ''); const i = t.lastIndexOf('['); return i >= 0 && !t.includes(']', i) && t.length - i < 24 && !new RegExp(MARCA.source).test(t.slice(i)) ? t.slice(0, i) : t; };
