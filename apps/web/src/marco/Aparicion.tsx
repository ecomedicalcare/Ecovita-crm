import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Aparición sutil de cada pantalla (pedido de Carlos): al cambiar de módulo, sus contenedores emergen uno tras otro
 * (ver kit/estilos/ecovita/aparicion.css). Se marcan los bloques visibles en orden de lectura; los que llegan poco
 * después (cuando terminan de cargar los datos) también emergen, durante el primer segundo y medio.
 * Eso ocurre la PRIMERA vez que se abre cada pantalla en la sesión. Al volver a una ya vista (sus datos están en
 * memoria: lib/consulta.ts) entra completa con un fundido corto, sin volver a construirse a la vista del usuario.
 */
const vistas = new Set<string>();
const CONTENEDORES = '.ck-card, .ck-tabs, .ck-goo, .ck-table-wrap, .ck-empty, .dash-card, section, table';
const MAX = 14;

export function Aparicion({ children }: { children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const raiz = caja.current;
    if (!raiz) return;
    if (vistas.has(pathname)) {
      raiz.classList.add('eco-vuelve');
      const fin = () => raiz.classList.remove('eco-vuelve');
      raiz.addEventListener('animationend', fin, { once: true });
      return () => raiz.removeEventListener('animationend', fin);
    }
    vistas.add(pathname);
    let n = 0;
    const vistos = new WeakSet<Element>();
    /** Emergen los contenedores (tarjetas, tablas, pestañas…) que no están dentro de otro contenedor, y los bloques
     *  de primer nivel que no tienen ninguno adentro (títulos, filtros sueltos). */
    const marcar = () => {
      const candidatos = [
        ...Array.from(raiz.querySelectorAll<HTMLElement>(CONTENEDORES)).filter((el) => !el.parentElement?.closest(CONTENEDORES) || !raiz.contains(el.parentElement.closest(CONTENEDORES))),
        ...Array.from(raiz.children).filter((el): el is HTMLElement => el instanceof HTMLElement && !el.querySelector(CONTENEDORES) && !el.matches(CONTENEDORES)),
        ...Array.from(raiz.children).flatMap((el) => Array.from(el.children)).filter((el): el is HTMLElement => el instanceof HTMLElement && !el.querySelector(CONTENEDORES) && !el.matches(CONTENEDORES)),
      ];
      // En orden de lectura
      candidatos.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      for (const el of candidatos) {
        // La página entera nunca emerge, solo sus bloques: si se animaba completa (pasaba cuando aún no tenía tarjetas),
        // Chrome lo contaba como un salto de toda la pantalla (0,079 en Órdenes; plan de rendimiento, 8-dic-2026)
        if (vistos.has(el) || el.matches('.ck-page')) continue;
        vistos.add(el);
        el.style.setProperty('--eco-i', String(Math.min(n++, MAX)));
        el.classList.add('eco-aparece');
        el.addEventListener('animationend', () => el.classList.remove('eco-aparece'), { once: true });
      }
    };
    marcar();
    const obs = new MutationObserver(marcar);
    obs.observe(raiz, { childList: true, subtree: true });
    const t = window.setTimeout(() => obs.disconnect(), 1500);
    return () => {
      obs.disconnect();
      window.clearTimeout(t);
    };
  }, [pathname]);

  return <div ref={caja} key={pathname}>{children}</div>;
}
