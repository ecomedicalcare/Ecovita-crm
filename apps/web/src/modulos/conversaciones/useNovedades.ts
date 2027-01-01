import { useEffect } from 'react';
import { novedades, refrescar } from './api';

const pausa = (ms: number, s: AbortSignal) => new Promise<void>((ok) => { const t = setTimeout(ok, ms); s.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });

/**
 * Ronda 3 · Mensajes al momento: con la pestaña a la vista deja una petición abierta y, en cuanto algo cambia, vuelve a pedir la
 * lista y la conversación. Si falla, espera cada vez más; mientras tanto sigue la actualización de cada 30 segundos.
 */
export function useNovedades() {
  useEffect(() => {
    let corte: AbortController | null = null, v = '';
    const seguir = async (s: AbortSignal) => {
      let fallos = 0;
      while (!s.aborted) {
        const t0 = Date.now();
        try {
          const r = await novedades(v, s);
          if (s.aborted) return;
          if (v && r.v !== v) refrescar();
          // Si el servidor contesta enseguida sin nada nuevo (muchas pantallas abiertas), no se le insiste
          const rapido = r.v === v && Date.now() - t0 < 5000;
          v = r.v; fallos = 0;
          if (rapido) await pausa(10_000, s);
        } catch { if (!s.aborted) await pausa(Math.min(60_000, 5000 * 2 ** fallos++), s); }
      }
    };
    const ver = () => {
      corte?.abort(); corte = null;
      if (!document.hidden) { corte = new AbortController(); void seguir(corte.signal); }
    };
    ver();
    document.addEventListener('visibilitychange', ver);
    return () => { document.removeEventListener('visibilitychange', ver); corte?.abort(); };
  }, []);
}
