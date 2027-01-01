import { ErrorApi, apiCruda } from './api';

/** Plan de mejoras de la IA, ronda 2 · Una respuesta de la API que llega por partes, una línea JSON cada vez. */
export async function apiPartes<T>(ruta: string, datos: unknown, alLlegar: (x: T) => void, signal?: AbortSignal): Promise<void> {
  const res = await apiCruda(ruta, datos, { tope: 240_000, signal }), lector = res.body?.getReader(), d = new TextDecoder();
  let resto = '';
  const soltar = (l: string) => { if (l.trim()) alLlegar(JSON.parse(l) as T); };
  try {
    for (;;) {
      const r = await lector?.read();
      if (!r || r.done) break;
      const ls = (resto + d.decode(r.value, { stream: true })).split('\n');
      resto = ls.pop() ?? '';
      ls.forEach(soltar);
    }
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ErrorApi(0, 'Se cortó la conexión mientras llegaba la respuesta.', 'red');
  }
  soltar(resto);
}
