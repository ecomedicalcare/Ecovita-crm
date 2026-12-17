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
  'group/item relative z-1 mx-2 my-px grid h-11 pointer-coarse:in-data-[density=compacta]:h-9 pointer-coarse:in-data-[density=amplia]:h-11.5 grid-cols-item items-center gap-x-2.5 rounded-md border border-transparent px-1 py-0 text-sm font-medium whitespace-nowrap text-barra/70 no-underline outline-none transition-colors duration-200 hover:text-barra focus-visible:text-barra focus-visible:ring-2 focus-visible:ring-barra-acento/55 pointer-fine:my-0 pointer-fine:h-8 pointer-fine:grid-cols-item-fino pointer-fine:gap-x-2 pointer-fine:text-xs aria-haspopup:grid-cols-item-padre pointer-fine:aria-haspopup:grid-cols-item-padre-fino pointer-coarse:active:bg-barra/10 md:in-[.collapsed]:mx-auto! md:in-[.collapsed]:my-0.5! md:in-[.collapsed]:flex md:in-[.collapsed]:size-11.5! md:in-[.collapsed]:rounded-lg md:in-[.collapsed]:justify-center md:in-[.collapsed]:p-0 [&_.icon]:z-1 [&_.icon]:size-4.25 [&_.icon]:justify-self-center [&_.icon]:transition [&_.icon]:duration-300 [&_.icon]:ease-rebote pointer-fine:[&_.icon]:size-3.75   animable:hover:[&_.icon]:scale-120 animable:focus-visible:[&_.icon]:scale-120 animable:active:[&_.icon]:scale-105  [&>.text]:truncate md:in-[.collapsed]:[&>.text]:hidden bg-no-repeat [&.is-navegando]:bg-linear-to-r [&.is-navegando]:from-ok/26 [&.is-navegando]:to-info/36 [&.is-navegando]:bg-size-[var(--sg-p,0%)_100%] [&.is-navegando]:transition-[background-size] [&.is-navegando]:duration-200';

/** Activo (la página abierta) fuera del rail (pie del menú: Vista aplicaciones, Configuración). ui-marco-1 (S5–S7 y S9,
 * Carlos 16-dic-2026), el mismo aspecto que el rail en los tres modos de Personalizar › «Módulo activo en el menú»:
 * · «Tinte suave» (data-sb=suave): tinte del acento de la paleta, sin anillo.
 * · «Color de la paleta» (paleta): el primario sólido de la paleta.
 * · «Degradado del botón» (boton): el mismo degradado de los botones principales. */
export const ITEM_ACTIVO =
  'active bg-barra-acento/14 font-semibold text-barra hover:text-barra dark:bg-primary-claro/16 in-data-[side=marino]:bg-primary-claro/16 [&_.icon]:text-barra-acento dark:[&_.icon]:text-primary-claro in-data-[sb=paleta]:bg-grad-1! in-data-[sb=boton]:bg-grad-1! in-data-[sb=boton]:bg-degradado in-data-[sb=paleta]:text-primary-foreground! in-data-[sb=paleta]:[&_.icon]:text-primary-foreground! in-data-[sb=paleta]:[&_svg]:text-primary-foreground! in-data-[sb=boton]:text-primary-foreground! in-data-[sb=boton]:[&_.icon]:text-primary-foreground! in-data-[sb=boton]:[&_svg]:text-primary-foreground!';

/** Padre de un submenú cuya página está abierta: tinte suave del acento; con color lleno, el tinte del primario. */
export const ITEM_PADRE_ACTIVO =
  'active is-parent-active bg-barra-acento/14 font-semibold text-barra dark:bg-primary-claro/16 [&_.icon]:text-barra in-data-[sb=paleta]:bg-primary/12! in-data-[sb=boton]:bg-primary/12! dark:in-data-[sb=paleta]:bg-primary-claro/16! dark:in-data-[sb=boton]:bg-primary-claro/16!';

/** Ítem de un submenú (y del flyout). */
export const SUBITEM =
  'group/item relative z-1 my-px flex items-center gap-2.5 rounded-md border border-transparent px-2.5 py-2 text-sm whitespace-nowrap text-barra/60 no-underline outline-none transition-colors duration-200 hover:text-barra focus-visible:ring-2 focus-visible:ring-primary/55 max-md:py-2.75 max-md:text-base pointer-coarse:min-h-11 pointer-coarse:active:bg-barra/8 [&_svg]:size-3.75 [&_svg]:shrink-0 [&_svg]:transition [&_svg]:duration-300 [&_svg]:ease-rebote  animable:hover:[&_svg]:scale-120  [&>.text]:flex-1 [&>.text]:truncate bg-no-repeat [&.is-navegando]:bg-linear-to-r [&.is-navegando]:from-ok/26 [&.is-navegando]:to-info/36 [&.is-navegando]:bg-size-[var(--sg-p,0%)_100%] [&.is-navegando]:transition-[background-size] [&.is-navegando]:duration-200';

/** Ítem de submenú activo fuera del rail (flotante del menú colapsado): acento con el punto de luz de Ecognia. */
export const SUBITEM_ACTIVO =
  'active bg-barra-acento/12 font-semibold text-barra before:absolute before:top-1/2 before:-left-2.5 before:size-1.75 before:-translate-y-1/2 before:rounded-full before:bg-luz before:shadow-luz dark:bg-primary-claro/14 in-data-[side=marino]:bg-primary-claro/14 in-data-[sb=paleta]:bg-grad-1! in-data-[sb=boton]:bg-grad-1! in-data-[sb=boton]:bg-degradado in-data-[sb=paleta]:text-primary-foreground! in-data-[sb=paleta]:[&_.icon]:text-primary-foreground! in-data-[sb=paleta]:[&_svg]:text-primary-foreground! in-data-[sb=boton]:text-primary-foreground! in-data-[sb=boton]:[&_.icon]:text-primary-foreground! in-data-[sb=boton]:[&_svg]:text-primary-foreground!';

/** Contador del menú: un solo tono neutro; solo lo urgente va en rojo (Carlos, 5-dic-2026, MAR-07). */
const NEUTRO = 'bg-barra/8 text-barra/70';
export const CONTADOR: Record<string, string> = {
  danger: 'bg-destructive text-destructive-foreground',
  warn: NEUTRO,
  info: NEUTRO,
  muted: NEUTRO,
};

/** Título de un grupo (Operaciones, Finanzas…), neutro y sin franja de color (MAR-09); colapsado queda una rayita gris. */
export const SEPARADOR =
  'crm-nav-separator group/sep flex items-center gap-2 rounded-md px-5 pt-3 pb-1.25 text-2xs font-bold tracking-wider text-barra/40 uppercase outline-none transition-colors duration-200 hover:text-barra/70 focus-visible:text-barra/80 focus-visible:ring-2 focus-visible:ring-barra-acento/45 focus-visible:ring-inset pointer-fine:pt-2 pointer-fine:pb-0.75 pointer-fine:text-micro [&>.text]:flex-1 md:in-[.collapsed]:pointer-events-none md:in-[.collapsed]:justify-center md:in-[.collapsed]:px-0 md:in-[.collapsed]:pt-2.25 md:in-[.collapsed]:pb-1.25 in-[.collapsed]:min-h-6 md:in-[.collapsed]:before:h-0.5 md:in-[.collapsed]:before:w-4 md:in-[.collapsed]:before:rounded-xs md:in-[.collapsed]:before:bg-barra/14 md:in-[.collapsed]:before:content-[\'\'] md:in-[.collapsed]:[&>.text]:hidden';

/** Liquid rail del menú (ui-6b; ui-marco-1 S4: el mismo salto de PestanasGoo, en vertical). La capa lleva el filtro
 * líquido (`filtro-rail`) y cubre solo el tramo entre el ítem de origen y el de destino. Las piezas van opacas dentro
 * de la capa (el filtro necesita alfa alta); el tono suave sale de la opacidad de la capa y, con color lleno, la capa
 * es opaca. Sin movimiento, el rail salta sin estirarse. */
export const RAIL =
  'crm-nav-indicator filtro-rail pointer-events-none invisible absolute inset-x-0 top-0 z-0 contain-paint opacity-22 dark:opacity-20 in-data-[side=marino]:opacity-20 in-data-[sb=paleta]:opacity-100! in-data-[sb=boton]:opacity-100! print:hidden';
/** Cuerpo del rail (la pastilla) y gotas que saltan entre el ítem de antes y el nuevo. */
export const GOTA =
  'absolute top-0 left-0 rounded-md bg-barra-acento dark:bg-primary-claro in-data-[side=marino]:bg-primary-claro in-data-[sb=paleta]:bg-grad-1! in-data-[sb=boton]:bg-grad-1! in-data-[sb=boton]:bg-degradado';
export const GOTA_SALTO =
  'absolute top-0 left-0 rounded-full opacity-0 bg-barra-acento dark:bg-primary-claro in-data-[side=marino]:bg-primary-claro in-data-[sb=paleta]:bg-grad-1! in-data-[sb=boton]:bg-grad-1!';

/** Activo dentro del menú con rail: el rail pinta el fondo; el ítem lleva la letra, el ícono en el acento (contraste
 * del ítem activo también con el menú colapsado) y, en alto contraste, un contorno. El anillo de foco no se toca. */
const RAIL_TEXTO =
  'active font-semibold text-barra hover:text-barra forced-colors:outline-2 forced-colors:-outline-offset-2 in-data-[sb=paleta]:text-primary-foreground! in-data-[sb=paleta]:[&_.icon]:text-primary-foreground! in-data-[sb=paleta]:[&_svg]:text-primary-foreground! in-data-[sb=boton]:text-primary-foreground! in-data-[sb=boton]:[&_.icon]:text-primary-foreground! in-data-[sb=boton]:[&_svg]:text-primary-foreground!';
export const ITEM_ACTIVO_RAIL = `${RAIL_TEXTO} [&_.icon]:text-barra-acento dark:[&_.icon]:text-primary-claro in-data-[side=marino]:[&_.icon]:text-primary-claro`;
export const SUBITEM_ACTIVO_RAIL = `${RAIL_TEXTO} before:absolute before:top-1/2 before:-left-2.5 before:size-1.75 before:-translate-y-1/2 before:rounded-full before:bg-luz before:shadow-luz`;
