import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useDesvanecer } from '@/kit';

/** Clases y fila compartidas por la barra de módulos vecinos y el menú propio del módulo (vista aplicaciones). */
export const ENLACE =
  'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-4 text-sm font-medium whitespace-nowrap text-muted-foreground no-underline outline-none transition-colors dur-control hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12 [&_svg]:size-4 dark:hover:bg-foreground/8';
/** Activo como el del menú lateral (HOM-4): sigue Personalizar › «Módulo activo en el menú» (tinte, color de la paleta o degradado). */
export const ACTIVO =
  'bg-primary/12 font-semibold text-foreground dark:bg-primary-claro/16 [&_svg]:text-primary dark:[&_svg]:text-primary-claro in-data-[sb=paleta]:bg-grad-1 in-data-[sb=boton]:bg-degradado in-data-[sb=paleta]:text-primary-foreground in-data-[sb=boton]:text-primary-foreground in-data-[sb=paleta]:[&_svg]:text-primary-foreground in-data-[sb=boton]:[&_svg]:text-primary-foreground';

/**
 * La barra empieza donde empieza la página (ESP-3, 31-dic-2026): copia el relleno lateral de la `.ck-page` que se ve, que
 * cambia con la densidad, el ancho y la página (Agenda y Pacientes van sin él). Con CSSOM, que la CSP permite.
 */
function useAlinear(fila: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const nav = fila.current!, main = nav.closest('main');
    if (!main) return;
    const alinear = () => {
      const p = main.querySelector('.ck-page');
      const cs = p ? getComputedStyle(p) : null;
      nav.style.paddingLeft = cs?.paddingLeft ?? '';
      nav.style.paddingRight = cs?.paddingRight ?? '';
    };
    let cuadro = 0;
    const pedir = () => { cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(alinear); }; // un cálculo por cuadro
    alinear();
    const ro = new ResizeObserver(pedir), mo = new MutationObserver(pedir);
    ro.observe(main);
    mo.observe(main, { childList: true, subtree: true }); // la página llega perezosa
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-density', 'data-container'] });
    return () => { cancelAnimationFrame(cuadro); ro.disconnect(); mo.disconnect(); };
  }, [fila]);
}

/** La fila que se desliza; con mouse, la rueda vertical la mueve de lado mientras quede contenido (RES-003, map-final). */
export function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  const fila = useRef<HTMLElement>(null);
  useDesvanecer(fila);
  useEffect(() => {
    const el = fila.current!;
    const rueda = (e: WheelEvent) => {
      const max = el.scrollWidth - el.clientWidth;
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || max <= 4 || (e.deltaY < 0 ? el.scrollLeft <= 0 : el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, []);
  useAlinear(fila);
  return (
    <nav ref={fila} aria-label={etiqueta} className="mb-6 flex items-center gap-2 overflow-x-auto max-md:hidden print:hidden">
      {children}
    </nav>
  );
}

