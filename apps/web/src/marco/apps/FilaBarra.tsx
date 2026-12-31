import { useEffect, useRef, type ReactNode } from 'react';
import { useDesvanecer } from '@/kit';

/** Clases y fila compartidas por la barra de módulos vecinos y el menú propio del módulo (vista aplicaciones). */
export const ENLACE =
  'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-4 text-sm font-medium whitespace-nowrap text-muted-foreground no-underline outline-none transition-colors dur-control hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12 [&_svg]:size-4 dark:hover:bg-foreground/8';
/** Activo como el del menú lateral (HOM-4): sigue Personalizar › «Módulo activo en el menú» (tinte, color de la paleta o degradado). */
export const ACTIVO =
  'bg-primary/12 font-semibold text-foreground dark:bg-primary-claro/16 [&_svg]:text-primary dark:[&_svg]:text-primary-claro in-data-[sb=paleta]:bg-grad-1 in-data-[sb=boton]:bg-degradado in-data-[sb=paleta]:text-primary-foreground in-data-[sb=boton]:text-primary-foreground in-data-[sb=paleta]:[&_svg]:text-primary-foreground in-data-[sb=boton]:[&_svg]:text-primary-foreground';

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
  return (
    <nav ref={fila} aria-label={etiqueta} className="mb-6 flex items-center gap-2 overflow-x-auto max-md:hidden print:hidden">
      {children}
    </nav>
  );
}

