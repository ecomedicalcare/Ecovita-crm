/**
 * Secciones de un módulo abierto desde Apps (app-4b, Carlos 12-dic-2026, docs/plan-vista-app.md): en el celular las
 * pestañas de la página pasan a una rejilla de íconos con el color del módulo (`ico-app`, --app que pone el marco en
 * <main data-app>), la etiqueta debajo y la activa marcada. En tablet y escritorio no cambia nada (todo va con max-md:).
 * Solo la barra principal de la página: no las de tarjetas, paneles ni modales, y solo si todas las pestañas llevan ícono.
 */
export function esSecciones(bar: HTMLElement, conIconos: boolean): boolean {
  const main = bar.closest<HTMLElement>('main[data-app]');
  if (!main || !conIconos) return false;
  if (bar.closest('.ck-card, .ck-modal, .ck-drawer, [role=tabpanel]')) return false;
  return main.querySelector('.ck-goo') === bar;
}

/** Barra: sin caja, sin pegarse arriba (taparía media pantalla), sin pastilla líquida ni flechas en el celular. */
export const BARRA_SECCIONES =
  'max-md:static max-md:w-full max-md:border-0! max-md:bg-transparent! max-md:p-0 max-md:shadow-none max-md:[&_.crm-sh]:hidden';
/** Rejilla (la capa de la pastilla líquida, el único span hijo, se oculta) de 4 columnas (3 en menos de 300 px): 8 px entre columnas y 16 entre filas, como Apps. */
export const NAV_SECCIONES = 'max-md:grid max-md:items-start max-md:grid-cols-4 max-md:gap-x-2 max-md:gap-y-4 max-md:overflow-visible max-md:p-0 xxs:grid-cols-3 max-md:[&>span]:hidden';
/** Cada sección: ícono arriba y nombre debajo (baja de línea, nunca se corta) y el número pegado al ícono, con las medidas de la celda
 * de Apps (modulos/apps/Rejilla.tsx). */
export const TAB_SECCIONES =
  'max-md:flex-col max-md:justify-start max-md:gap-2 max-md:rounded-lg max-md:p-2 max-md:break-words max-md:text-xs max-md:leading-tight max-md:font-medium max-md:whitespace-normal max-md:text-center max-md:text-muted-foreground! max-md:[&.is-active]:text-foreground! max-md:[&.is-active]:font-bold max-md:[&>span:last-of-type]:absolute max-md:[&>span:last-of-type]:top-0 max-md:[&>span:last-of-type]:right-1/2 max-md:[&>span:last-of-type]:translate-x-8 max-md:[&>span:last-of-type]:h-6 max-md:[&>span:last-of-type]:min-w-6 max-md:[&>span:last-of-type]:px-1 max-md:[&>span:last-of-type]:ring-2 max-md:[&>span:last-of-type]:ring-background max-md:[&>span:last-of-type]:bg-destructive! max-md:[&>span:last-of-type]:text-destructive-foreground!';
/** Pastilla del ícono con el color del módulo, del tamaño de Apps (56 px); la activa lleva un anillo y letra en negrita. */
export const ICONO_SECCIONES =
  'max-md:ico-app max-md:size-14 max-md:rounded-2xl max-md:[&_svg]:size-6 max-md:in-[.is-active]:ring-2 max-md:in-[.is-active]:ring-foreground/25 max-md:in-[.is-active]:ring-offset-2 max-md:in-[.is-active]:ring-offset-background';
