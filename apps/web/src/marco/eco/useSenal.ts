import { useEffect, type RefObject } from 'react';
import { buscar } from './recorridos/buscar';

const AIRE = 12, ORILLA = 8;
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * eco-3 · Mantiene la luz sobre lo que se explica y la tarjeta a su lado, aunque la pantalla se mueva, cambie de tamaño o
 * se vuelva a dibujar. La tarjeta va donde quepa sin taparlo: debajo, arriba, a un lado o, si es muy grande, en la esquina.
 */
export function useSenal(busca: string | null, foco: RefObject<HTMLDivElement | null>, tarjeta: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let raf = 0, antes = '', el = busca ? buscar(busca) : null;
    if (el) {
      const r = el.getBoundingClientRect(), alto = document.getElementById('crmHeader')?.getBoundingClientRect().bottom ?? 0;
      if (r.top < alto + ORILLA || r.bottom > innerHeight - (tarjeta.current?.offsetHeight ?? 180) - 32) {
        // Arriba, sin quedar detrás de la cabecera, si no cabe con la tarjeta debajo; si caben los dos, más al centro
        const cabe = (innerHeight - r.height) / 3 + r.height + (tarjeta.current?.offsetHeight ?? 240) + 32 < innerHeight;
        const y = r.top - (cabe ? Math.max(alto + 16, (innerHeight - r.height) / 3) : alto + 16);
        window.scrollBy({ top: y, behavior: 'instant' });
      }
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    const cuadro = () => {
      raf = requestAnimationFrame(cuadro);
      const f = foco.current, t = tarjeta.current;
      if (!f || !t) return;
      if (busca && !el?.isConnected) el = buscar(busca);
      const W = document.documentElement.clientWidth, H = window.innerHeight, w = t.offsetWidth, h = t.offsetHeight, r = el?.getBoundingClientRect();
      const clave = [W, H, w, h, r?.left, r?.top, r?.width, r?.height].map((n) => Math.round(n ?? -1)).join();
      if (clave === antes) return;
      antes = clave;
      if (!r) {
        Object.assign(f.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
        t.style.transform = `translate(${Math.round((W - w) / 2)}px, ${Math.round((H - h) / 2)}px)`;
        return;
      }
      const x0 = Math.max(4, r.left - 4), y0 = Math.max(4, r.top - 4), x1 = Math.min(W - 4, r.right + 4), y1 = Math.min(H - 4, r.bottom + 4);
      Object.assign(f.style, { left: `${x0}px`, top: `${y0}px`, width: `${Math.max(0, x1 - x0)}px`, height: `${Math.max(0, y1 - y0)}px` });
      const cx = entre((x0 + x1) / 2 - w / 2, ORILLA, W - w - ORILLA), cy = entre((y0 + y1) / 2 - h / 2, ORILLA, H - h - ORILLA);
      const [x, y] = H - y1 >= h + AIRE + ORILLA ? [cx, y1 + AIRE]
        : y0 >= h + AIRE + ORILLA ? [cx, y0 - h - AIRE]
        : W - x1 >= w + AIRE + ORILLA ? [x1 + AIRE, cy]
        : x0 >= w + AIRE + ORILLA ? [x0 - w - AIRE, cy]
        : [W - w - ORILLA * 2, H - h - ORILLA * 2];
      t.style.transform = `translate(${Math.round(Math.max(ORILLA, x))}px, ${Math.round(Math.max(ORILLA, y))}px)`;
    };
    cuadro();
    return () => cancelAnimationFrame(raf);
  }, [busca, foco, tarjeta]);
}
