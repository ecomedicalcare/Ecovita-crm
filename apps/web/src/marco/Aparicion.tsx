import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Aparición sutil de cada pantalla (pedido de Carlos): al cambiar de módulo, sus contenedores emergen uno tras otro
 * (ver kit/estilos/ecovita/aparicion.css). Se marcan los bloques visibles en orden de lectura; los que llegan poco
 * después (cuando terminan de cargar los datos) también emergen, durante el primer segundo y medio, sin espera.
 * Eso ocurre la PRIMERA vez que se abre cada pantalla en la sesión. Al volver a una ya vista (sus datos están en
 * memoria: lib/consulta.ts) entra completa con un fundido corto, sin volver a construirse a la vista del usuario.
 */
const vistas = new Set<string>();
/** Para el fundido entre módulos (marco/cruce.ts): solo se usa al volver a una pantalla ya vista. */
export const yaVista = (ruta: string) => vistas.has(ruta);
const CONTENEDORES = '.ck-card, .ck-tabs, .ck-goo, .ck-table-wrap, .ck-empty, .dash-card, section, table';
/** Tope del escalonado: los primeros 5 bloques entran uno tras otro (30 ms entre uno y otro) y lo demás junto con el
 *  último, así la entrada completa dura como mucho 400 ms (280 + 4 × 30; Carlos, 30-dic: 300–400 ms en total). */
const MAX = 4;
/** Lo que es carga (esqueletos) no emerge ni gasta turno: si no, el contenido real esperaba detrás de él (MOT-001). */
const CARGA = '[aria-busy="true"], [data-esqueleto], .ck-skel, .eco-esqueleto';

export function Aparicion({ children }: { children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const raiz = caja.current;
    if (!raiz) return;
    if (vistas.has(pathname)) {
      // Con el fundido entre módulos (marco/cruce.ts) ya hay uno: no se suma el propio
      if (document.documentElement.classList.contains('eco-cruce')) return;
      raiz.classList.add('eco-vuelve');
      // Solo el fin de su propia animación: el de un hijo también sube hasta aquí y la cortaba antes (PRE-007)
      const fin = (e: AnimationEvent) => { if (e.target === raiz) { raiz.classList.remove('eco-vuelve'); raiz.removeEventListener('animationend', fin); } };
      raiz.addEventListener('animationend', fin);
      return () => raiz.removeEventListener('animationend', fin);
    }
    vistas.add(pathname);
    // De la fila a la ficha del paciente (elemento compartido): ese fundido ya es la entrada
    if (document.documentElement.classList.contains('eco-ficha-vt')) return;
    let primera = true;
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
        // El Dashboard tiene su propia entrada pieza por pieza (inicio/useEntrada.ts)
        if (vistos.has(el) || el.matches('.ck-page') || el.matches(CARGA) || el.closest(CARGA) || el.closest('.entrada-dash')) continue;
        vistos.add(el);
        // Lo que llega después del primer cuadro (con los datos) entra sin espera: los datos ya están
        el.style.setProperty('--eco-i', String(primera ? Math.min(n++, MAX) : 0));
        el.classList.add('eco-aparece');
        const fin = (e: AnimationEvent) => { if (e.target === el) { el.classList.remove('eco-aparece'); el.removeEventListener('animationend', fin); } };
        el.addEventListener('animationend', fin);
      }
      primera = false;
    };
    marcar();
    // Los cambios se juntan en un cuadro: antes se recorría y ordenaba todo en cada mutación (PRE-009)
    let cuadro = 0;
    const obs = new MutationObserver(() => { if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; marcar(); }); });
    obs.observe(raiz, { childList: true, subtree: true });
    const t = window.setTimeout(() => obs.disconnect(), 1500);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(cuadro);
      window.clearTimeout(t);
    };
  }, [pathname]);

  return <div ref={caja} key={pathname}>{children}</div>;
}
