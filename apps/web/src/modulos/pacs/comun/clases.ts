import type { ModalidadPacs } from '@ecovita/shared';

/**
 * Clases de PACS en Tailwind (twm-pacs-a, Carlos 19-dic-2026): las que repiten la bandeja, el estudio y el envío.
 * Colores de categoría en estilos/tokens-pacs.css. El color de la modalidad va solo como punto o barra, nunca como letra
 * (contraste AA en claro y oscuro); el acento nunca pinta letra (R7).
 */

/** Punto de 8 px con el color de la modalidad. */
export const PUNTO_MOD: Record<ModalidadPacs, string> = {
  ECO: 'bg-pacs-eco',
  RX: 'bg-pacs-rx',
  TAC: 'bg-pacs-tac',
  RMN: 'bg-pacs-rmn',
  OTR: 'bg-pacs-otr',
};

/** Tarjeta de una sección del estudio: relleno igual en los 4 lados (reglas de espaciado). */
export const SECCION = 'ck-card grid min-w-0 content-start gap-4 p-4 sm:p-6';
/** Título de una sección (h2/h3): ícono gris, texto neutro, extra a la derecha. */
export const SECCION_T = 'm-0 flex min-w-0 flex-wrap items-center gap-2 text-base font-semibold text-foreground [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground';
/** Texto secundario de una línea. */
export const SUB = 'block text-xs text-muted-foreground';
/** Caja de texto clínico (impresión diagnóstica): fondo suave, se parte en palabras largas. */
export const CAJA_TEXTO = 'm-0 rounded-md bg-muted p-4 leading-relaxed break-words';
/** Botón de texto que parece enlace (nombre del paciente, historial): 48 px de alto en táctil. */
export const ENLACE = 'inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent p-0 text-left text-inherit outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12 hover:underline hover:underline-offset-3';
/** Lista sin viñetas en columna. */
export const LISTA = 'm-0 grid list-none gap-2 p-0';

/** Botón de herramienta del visor (fondo negro fijo): 32 px con mouse, 48 px en táctil; el activo en cian del visor. */
export const HERRAMIENTA = 'inline-grid h-8 min-w-8 flex-none cursor-pointer place-items-center rounded-md border border-visor-linea bg-visor-boton px-2 text-xs font-bold text-visor-texto transition-colors outline-none hover:bg-visor-boton-sobre focus-visible:ring-2 focus-visible:ring-visor-activo disabled:cursor-default disabled:opacity-35 pointer-coarse:min-h-12 pointer-coarse:min-w-12 [&>svg]:size-4';
export const HERRAMIENTA_ON = 'border-visor-activo bg-visor-activo text-visor hover:bg-visor-activo';
/** Título pequeño en mayúsculas de cada sección del informe mostrada como texto (versiones, plantillas). */
export const TITULO_HTML = 'm-0 text-xs font-semibold tracking-wide text-muted-foreground uppercase';

/** Pone una variable CSS en el elemento por CSSOM (la CSP no admite estilo en línea): `ref={conVar('--cc', color)}`. */
export const conVar = (k: string, v: string | number) => (el: HTMLElement | null) => { el?.style.setProperty(k, String(v)); };

/** Borde con el color de la modalidad (punto de la línea de tiempo y franja del estudio elegido). */
export const BORDE_MOD: Record<ModalidadPacs, string> = {
  ECO: 'border-pacs-eco',
  RX: 'border-pacs-rx',
  TAC: 'border-pacs-tac',
  RMN: 'border-pacs-rmn',
  OTR: 'border-pacs-otr',
};
/** Punto a medio llenar (informe en borrador) con el color de la modalidad. */
export const MEDIO_MOD: Record<ModalidadPacs, string> = {
  ECO: 'bg-linear-to-r from-pacs-eco from-50% to-card to-50%',
  RX: 'bg-linear-to-r from-pacs-rx from-50% to-card to-50%',
  TAC: 'bg-linear-to-r from-pacs-tac from-50% to-card to-50%',
  RMN: 'bg-linear-to-r from-pacs-rmn from-50% to-card to-50%',
  OTR: 'bg-linear-to-r from-pacs-otr from-50% to-card to-50%',
};
/** Botón pequeño de las tarjetas de la historia: 32 px con mouse, 48 px en táctil. */
export const BOTON_XS = 'h-8 px-2 text-xs pointer-coarse:min-h-12';

/** Pone estilos calculados (posición y tamaño) por CSSOM, sin estilo en línea: `ref={conEstilo({ left: '10%' })}`. */
export const conEstilo = (e: Partial<CSSStyleDeclaration>) => (el: HTMLElement | null) => { if (el) Object.assign(el.style, e); };
