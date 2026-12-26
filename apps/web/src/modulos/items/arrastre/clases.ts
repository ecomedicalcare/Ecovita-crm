/**
 * Clases del arrastre de Ítems (Parte B, M1, 25-dic-2026; antes arrastre/arrastre.css). El controlador las pone y las
 * quita con `pon` y `quita`; Tailwind las encuentra aquí. Animaciones en estilos/tokens-inventario.css.
 */

/** Pone o quita todas las clases de una cadena. */
export const pon = (el: Element | null | undefined, clases: string) => el?.classList.add(...clases.split(' '));
export const quita = (el: Element | null | undefined, clases: string) => el?.classList.remove(...clases.split(' '));

/** Asa ⠿ de cada fila o tarjeta: tenue con el mouse (se aviva al pasar por la fila) y siempre visible en táctil. */
export const ASA = 'grid h-8 w-5 flex-none cursor-grab touch-none place-items-center rounded-md text-muted-foreground opacity-35 transition-opacity pointer-coarse:size-12 pointer-coarse:opacity-80 group-hover/arr:bg-primary/12 group-hover/arr:text-primary group-hover/arr:opacity-100 [&>svg]:size-4';

/** Fila o tarjeta que se puede arrastrar: invita con el borde del acento al pasar el mouse. */
export const ARRASTRABLE = 'group/arr cursor-grab hover:bg-primary/6 hover:shadow-arr';

/** Táctil: se mantuvo presionada y ya se va a levantar. */
export const LISTA = 'ring-2 ring-primary';

/** El hueco que deja el ítem levantado: tenue y punteado. */
export const HUECO = 'pointer-events-none opacity-35 saturate-40 outline-2 outline-primary/60 outline-dashed -outline-offset-2';

/** El ítem sobre el que se suelta (cambiar el código): borde y fondo del acento. */
export const DESTINO = 'relative bg-primary/8 outline-2 outline-primary -outline-offset-2';

/** Etiqueta «pasa a ITM…» del destino. */
export const ETIQUETA = 'mt-1 inline-flex self-start rounded-full bg-primary px-2 py-0.5 text-2xs font-extrabold text-primary-foreground animable:animate-it-etiqueta';

/** El clon que sigue al dedo o al mouse: va en <body>, flota con sombra y se inclina según la velocidad. */
export const CLON = 'pointer-events-none fixed z-9750 m-0 box-border origin-top-left rounded-2xl bg-card text-foreground shadow-lg ring-1 ring-primary/35 transition-transform duration-300';

/** Clon levantado: un poco más grande. */
export const ALZADA = 'scale-103';

/** Contador de ítems levantados (selección múltiple), arriba a la izquierda del clon. */
export const CUANTOS = 'absolute -top-2.5 -left-2.5 inline-flex min-w-6 items-center justify-center rounded-full bg-destructive px-2 py-0.5 text-xs font-extrabold text-white shadow-md';

/** Código del destino sobre el clon, arriba a la derecha. */
export const CODIGO = 'absolute -top-2.5 right-3 inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-xs font-extrabold text-primary-foreground shadow-md animable:animate-it-etiqueta';

/** Destello al caer en su sitio o al guardar. */
export const DESTELLO = 'pointer-events-none fixed z-9740 rounded-2xl border-2 border-primary ring-6 ring-primary/20';

/** Mientras se arrastra, todo muestra la mano cerrada y no se selecciona texto. */
export const AGARRA = 'cursor-grabbing select-none **:cursor-grabbing';

/** El código que acaba de cambiar se ilumina. */
export const CAMBIO = 'animable:animate-it-codigo';

/** Bandeja: la categoría o subcategoría bajo el dedo. */
export const SOBRE = 'border-k bg-k/10 ring-4 ring-k/15 -translate-y-1';
export const SOBRE_CHIP = 'border-k bg-k text-white scale-108';
/** La categoría cuando el dedo está sobre una de sus subcategorías. */
export const SOBRE_SUB = 'border-k/55';
/** La que recibe el ítem suelta una onda. */
export const RECIBE = 'animable:animate-it-recibe';
