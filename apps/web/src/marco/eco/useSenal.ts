import { useEffect, type RefObject } from 'react';
import { buscar } from './recorridos/buscar';

const AIRE = 16, orilla = (W: number) => (W < 360 ? 8 : 16);
const cabecera = () => document.getElementById('crmHeader');
/** Hasta dónde tapa la cabecera; en pantallas bajas se va con la página y no tapa nada. */
const techoDe = (el: Element) => (cabecera()?.contains(el) ? 0 : Math.max(0, cabecera()?.getBoundingClientRect().bottom ?? 0));
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * eco-3 · Mantiene la luz sobre lo que se explica y la tarjeta a su lado, aunque la pantalla se mueva, cambie de tamaño o
 * se vuelva a dibujar. En pantallas grandes la explicación va en el panel y aquí solo se mueve la luz. La tarjeta va donde quepa sin taparlo: debajo, arriba, a un lado o, si es muy grande, en la esquina.
 */
export function useSenal(busca: string | null, enMarco: boolean, foco: RefObject<HTMLDivElement | null>, tarjeta: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let raf = 0, luego = 0, antes = '', medida = '', el = busca ? buscar(busca, enMarco) : null;
    const ver = () => {
      if (!el?.isConnected) return;
      // Primero que se vea; después se acomoda, porque lo muy alto quedaría detrás de la cabecera
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const r = el.getBoundingClientRect(), alto = techoDe(el);
      if (r.top < alto + 8 || r.bottom > innerHeight - (tarjeta.current?.offsetHeight ?? 0) - 32) {
        // Arriba, sin quedar detrás de la cabecera, si no cabe con la tarjeta debajo; si caben los dos, más al centro
        const cabe = (innerHeight - r.height) / 3 + r.height + (tarjeta.current?.offsetHeight ?? 0) + 32 < innerHeight;
        const y = r.top - (cabe ? Math.max(alto + 16, (innerHeight - r.height) / 3) : alto + 16);
        window.scrollBy({ top: y, behavior: 'instant' });
      }
    };
    const cuadro = () => {
      raf = requestAnimationFrame(cuadro);
      const f = foco.current, t = tarjeta.current;
      if (!f) return;
      if (busca && !el?.isConnected) el = buscar(busca, enMarco);
      const W = document.documentElement.clientWidth, H = window.innerHeight, w = t?.offsetWidth ?? 0, h = t?.offsetHeight ?? 0;
      // Al empezar, al girar la tablet o al pasar de panel a tarjeta; otra vez cuando la pantalla termina de acomodarse
      if (medida !== `${W},${H},${!!t}`) { medida = `${W},${H},${!!t}`; ver(); clearTimeout(luego); luego = window.setTimeout(ver, 300); }
      const r = el?.getBoundingClientRect();
      const clave = [W, H, w, h, r?.left, r?.top, r?.width, r?.height].map((n) => Math.round(n ?? -1)).join();
      if (clave === antes) return;
      antes = clave;
      if (!r) {
        Object.assign(f.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
        if (t) t.style.transform = `translate(${Math.round((W - w) / 2)}px, ${Math.round((H - h) / 2)}px)`;
        return;
      }
      const x0 = Math.max(4, r.left - 4), techo = techoDe(el!), y0 = Math.max(4, r.top - 4, Math.min(techo + 4, r.bottom)), x1 = Math.min(W - 4, r.right + 4), y1 = Math.min(H - 4, r.bottom + 4);
      Object.assign(f.style, { left: `${x0}px`, top: `${y0}px`, width: `${Math.max(0, x1 - x0)}px`, height: `${Math.max(0, y1 - y0)}px` });
      // Con el panel a la derecha no hay tarjeta que acomodar
      if (!t) return;
      const ORILLA = orilla(W);
      // En el celular ocupa casi todo el ancho: siempre centrada, para que no salte de lado entre pasos
      const cx = W - w < 64 ? (W - w) / 2 : entre((x0 + x1) / 2 - w / 2, ORILLA, W - w - ORILLA), cy = entre((y0 + y1) / 2 - h / 2, ORILLA, H - h - ORILLA);
      const [x, y] = H - y1 >= h + AIRE + ORILLA ? [cx, y1 + AIRE]
        : y0 >= h + AIRE + ORILLA ? [cx, y0 - h - AIRE]
        : W - x1 >= w + AIRE + ORILLA ? [x1 + AIRE, cy]
        : x0 >= w + AIRE + ORILLA ? [x0 - w - AIRE, cy]
        : [W - w < 64 ? cx : W - w - ORILLA, H - h - ORILLA];
      t.style.transform = `translate(${Math.round(Math.max(8, x))}px, ${Math.round(Math.max(8, Math.min(y, H - h - 8)))}px)`;
    };
    cuadro();
    return () => { cancelAnimationFrame(raf); clearTimeout(luego); };
  }, [busca, enMarco, foco, tarjeta]);
}
