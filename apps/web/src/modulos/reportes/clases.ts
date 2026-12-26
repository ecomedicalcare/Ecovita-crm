/**
 * Clases de Reportes · Parte B M1 (26-dic-2026): reemplazan kit/estilos/modulos/reportes.css (prefijo rp-). El acento
 * sigue a Personalizar; los colores con significado (estados, ingresos, gastos) son los de `C` en piezas.tsx.
 */
/** Fila de cifras grandes (4 en escritorio, 2 en tablet, 1 en el celular). */
export const KPIS = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4';
/** Cifras que se acomodan solas (conciliación, producción, contables). */
export const CIFRAS = 'grid grid-cols-rp-cifras gap-4';
/** Rejilla de 12 columnas de las tarjetas de gráficas. */
export const REJILLA = 'grid grid-cols-12 gap-4';
/** Dos tarjetas lado a lado si caben. */
export const DOS = 'grid grid-cols-rp-dos items-start gap-4';
/** Nota al pie, pequeña y en gris. */
export const NOTA = 'm-0 flex items-start gap-2 text-xs text-muted-foreground [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:flex-none';
/** Texto de «sin datos» dentro de una tarjeta. */
export const SIN_DATOS = 'm-0 p-4 text-center text-sm text-muted-foreground';
/** Cifras chicas en cajitas con el tinte del acento. */
export const STATS = 'grid grid-cols-rp-stats gap-2';
export const STAT = 'grid min-w-0 gap-0.5 rounded-lg bg-primary/7 px-3 py-2 [&>b]:text-base [&>b]:wrap-anywhere [&>b]:tabular-nums [&>span]:text-xs [&>span]:text-muted-foreground';
export const STAT_ALERTA = 'bg-destructive/9 [&>b]:text-destructive-texto';
/** Renglones con su monto a la derecha (almacenes, balance…). */
export const RENGLONES = 'm-0 grid list-none grid-cols-rp-renglones gap-2 p-0';
export const RENGLON = 'flex min-w-0 items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 [&>span]:flex [&>span]:min-w-0 [&>span]:flex-col [&>span]:text-sm [&>span]:font-semibold [&>span]:wrap-anywhere [&_small]:text-xs [&_small]:font-normal [&_small]:text-muted-foreground [&>b]:tabular-nums [&>b]:whitespace-nowrap';
/** Número negativo o fuera de tolerancia. */
export const NEG = 'text-destructive-texto';
/** Detalle pequeño debajo del valor de una celda. */
export const DETALLE = 'block text-xs font-normal text-muted-foreground';
/** Cifra de la conciliación (cuadra o no): borde y color según el resultado. */
export const CONC = 'flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-card p-4 [&>svg]:size-6 [&>svg]:flex-none [&>svg]:text-muted-foreground [&>span]:flex [&>span]:min-w-0 [&>span]:flex-col [&_small]:text-xs [&_small]:font-bold [&_small]:tracking-wide [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-xl [&_b]:whitespace-nowrap [&_b]:tabular-nums [&_em]:text-xs [&_em]:text-muted-foreground [&_em]:not-italic';
export const CONC_OK = 'border-ok/40 [&>svg]:text-ok-texto [&_b]:text-ok-texto';
export const CONC_MAL = 'border-aviso/45 [&>svg]:text-aviso-texto [&_b]:text-aviso-texto';
/** Cuenta que se concilia: botón que se marca y se desmarca. */
export const CTA = 'flex min-w-0 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-muted/60 px-3 py-2 text-left text-foreground transition [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground [&>span]:flex [&>span]:min-w-0 [&>span]:flex-1 [&>span]:basis-36 [&>span]:flex-col [&>span]:gap-0.5 [&_b]:text-sm [&_b]:wrap-anywhere [&>em]:ml-auto [&>em]:font-bold [&>em]:whitespace-nowrap [&>em]:tabular-nums [&>em]:not-italic focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';
export const CTA_ON = 'border-primary/45 bg-primary/8 [&>svg]:text-primary';
/** Aviso de un renglón (sin costo, negativos, movimientos posteriores). */
export const AVISO = 'flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm text-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-primary';
