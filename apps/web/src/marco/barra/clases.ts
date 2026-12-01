/**
 * Clases de Tailwind del menú lateral (plan CSS propio, fase B3). Un solo lugar para el aspecto de sus ítems, así
 * el menú, los favoritos y el flyout se ven igual.
 *
 * Estados del menú (marco/estado.tsx) como variantes:
 * - `COL` = colapsado en escritorio (`.crm-sidebar.collapsed`, desde md); en el celular `.collapsed` es el cajón
 *   cerrado y se ve completo, por eso va con `md:`.
 * - `pointer-fine:` = con mouse, más compacto (como el CRM); el tamaño base es el táctil.
 * Las clases `crm-nav-item`, `crm-submenu-item`, `active`, `badge-count`… siguen solo como ganchos de JS (píldora,
 * teclado, tooltip) y de Personalizar (personalizar/estilos.ts) hasta la fase B4.
 */

/** Ítem principal del menú (enlace, padre de submenú o deshabilitado). */
export const ITEM =
  'group/item relative z-1 mx-3 my-px grid h-11 pointer-coarse:in-data-[density=compacta]:h-9 pointer-coarse:in-data-[density=amplia]:h-11.5 grid-cols-item items-center gap-x-2.5 rounded-full border border-transparent py-0 pr-2.5 pl-1 text-sm font-medium whitespace-nowrap text-barra/70 no-underline outline-none transition-colors duration-200 hover:text-barra focus-visible:text-barra focus-visible:ring-2 focus-visible:ring-barra-acento/55 pointer-fine:my-0 pointer-fine:h-8 pointer-fine:grid-cols-item-fino pointer-fine:gap-x-2 pointer-fine:text-xs aria-haspopup:grid-cols-item-padre pointer-fine:aria-haspopup:grid-cols-item-padre-fino pointer-coarse:active:bg-barra/10 md:in-[.collapsed]:mx-auto! md:in-[.collapsed]:my-0.5! md:in-[.collapsed]:flex md:in-[.collapsed]:size-11.5! md:in-[.collapsed]:justify-center md:in-[.collapsed]:p-0 [&_.icon]:z-1 [&_.icon]:size-4.25 [&_.icon]:justify-self-center [&_.icon]:transition [&_.icon]:duration-300 [&_.icon]:ease-rebote pointer-fine:[&_.icon]:size-3.75 hover:[&_.icon]:text-barra-acento focus-visible:[&_.icon]:text-barra-acento animable:hover:[&_.icon]:scale-120 animable:focus-visible:[&_.icon]:scale-120 animable:active:[&_.icon]:scale-105 dark:hover:[&_.icon]:text-primary-claro [&>.text]:truncate md:in-[.collapsed]:[&>.text]:hidden bg-no-repeat [&.is-navegando]:bg-linear-to-r [&.is-navegando]:from-ok/26 [&.is-navegando]:to-info/36 [&.is-navegando]:bg-size-[var(--sg-p,0%)_100%] [&.is-navegando]:transition-[background-size] [&.is-navegando]:duration-200';

/** Activo (la página abierta): degradado y borde de la paleta. */
export const ITEM_ACTIVO =
  'active border-barra-activo-borde bg-linear-to-b from-barra-activo-1 to-barra-activo-2 font-semibold text-barra-activo-texto shadow-item-activo hover:text-barra-activo-texto dark:shadow-item-activo-oscuro [&_.icon]:text-barra-activo-texto hover:[&_.icon]:text-barra-activo-texto dark:hover:[&_.icon]:text-barra-activo-texto';

/** Padre de un submenú cuya página está abierta: tinte suave del acento. */
export const ITEM_PADRE_ACTIVO =
  'active is-parent-active bg-linear-to-r from-barra-acento/12 to-barra-acento/4 font-semibold text-barra-acento hover:bg-none dark:text-primary-claro [&_.icon]:text-barra-activo-texto';

/** Ítem de un submenú (y del flyout). */
export const SUBITEM =
  'group/item relative z-1 my-px flex items-center gap-2.5 rounded-full border border-transparent px-2.5 py-2 text-sm whitespace-nowrap text-barra/60 no-underline outline-none transition-colors duration-200 hover:text-barra focus-visible:ring-2 focus-visible:ring-primary/55 max-md:py-2.75 max-md:text-base pointer-coarse:min-h-11 pointer-coarse:active:bg-barra/8 [&_svg]:size-3.75 [&_svg]:shrink-0 [&_svg]:transition [&_svg]:duration-300 [&_svg]:ease-rebote hover:[&_svg]:text-barra-acento animable:hover:[&_svg]:scale-120 dark:hover:[&_svg]:text-primary-claro [&>.text]:flex-1 [&>.text]:truncate bg-no-repeat [&.is-navegando]:bg-linear-to-r [&.is-navegando]:from-ok/26 [&.is-navegando]:to-info/36 [&.is-navegando]:bg-size-[var(--sg-p,0%)_100%] [&.is-navegando]:transition-[background-size] [&.is-navegando]:duration-200';

/** Ítem de submenú activo: acento con su punto a la izquierda. */
export const SUBITEM_ACTIVO =
  'active bg-primary/10 font-semibold text-primary before:absolute before:top-1/2 before:-left-3 before:size-1.75 before:-translate-y-1/2 before:rounded-full before:bg-primary before:ring-3 before:ring-primary/20 dark:bg-primary-claro/14 dark:text-primary-claro dark:before:bg-primary-claro in-data-[side=marino]:bg-primary-claro/14 in-data-[side=marino]:text-primary-claro';

/** Contador del menú, por tono. */
export const CONTADOR: Record<string, string> = {
  danger: 'bg-destructive text-destructive-foreground ring-3 ring-destructive/14',
  warn: 'bg-aviso/16 text-aviso dark:bg-aviso/18',
  info: 'bg-barra-acento/12 text-barra-acento dark:bg-primary-claro/16 dark:text-primary-claro',
  muted: 'bg-barra/7 text-barra/55',
};

/** Fases de los módulos en camino (F1…F4): color propio con fondo y borde suaves. */
export const FASE: Record<string, string> = {
  f1: 'text-info bg-info/13 border-info/32',
  f2: 'text-primary bg-primary/13 border-primary/32 dark:text-primary-claro',
  f3: 'text-aviso bg-aviso/13 border-aviso/32',
  f4: 'text-destructive-texto bg-destructive/13 border-destructive/32',
};

/** Título de un grupo (Operaciones, Finanzas…) con su rayita de acento; colapsado queda solo la rayita. */
export const SEPARADOR =
  'crm-nav-separator group/sep flex items-center gap-2 rounded-lg px-5 pt-3 pb-1.25 text-2xs font-bold tracking-wider text-barra/40 uppercase outline-none transition-colors duration-200 before:h-0.5 before:w-3 before:rounded-xs before:bg-barra-acento/45 before:transition-all before:duration-200 before:content-[\'\'] hover:text-barra/70 hover:before:w-4.5 hover:before:bg-barra-acento focus-visible:text-barra/80 focus-visible:ring-2 focus-visible:ring-barra-acento/45 focus-visible:ring-inset pointer-fine:pt-2 pointer-fine:pb-0.75 pointer-fine:text-micro dark:before:bg-primary-claro/45 [&>.text]:flex-1 md:in-[.collapsed]:pointer-events-none md:in-[.collapsed]:justify-center md:in-[.collapsed]:px-0 md:in-[.collapsed]:pt-2.25 md:in-[.collapsed]:pb-1.25 md:in-[.collapsed]:before:w-4 md:in-[.collapsed]:before:bg-barra/14 md:in-[.collapsed]:[&>.text]:hidden';
