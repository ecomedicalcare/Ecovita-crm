/**
 * Clases con Tailwind de kit/piezas-accion.tsx (antes kit/estilos/15-piezas-accion.css; hilo «Pasar el CSS viejo a
 * Tailwind», 28-dic-2026). Los tokens (letra pz-*, colores tl-*, animaciones) están en estilos/tokens-kit-piezas.css.
 */
export const GIRO = 'size-[1em] rounded-full border-2 border-current border-r-transparent animable:animate-giro';

/** Mantener para confirmar: --hp (0 a 1) llena el fondo. */
export const HOLD =
  'relative inline-flex min-h-[40px] cursor-pointer touch-none items-center justify-center overflow-hidden rounded-graf-12 border-[1.5px] border-tl-danger bg-card px-4 text-pz-84 font-bold text-tl-danger select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tl-danger disabled:cursor-not-allowed disabled:opacity-50 [&>i]:absolute [&>i]:inset-0 [&>i]:origin-left [&>i]:scale-x-[var(--hp)] [&>i]:bg-[color-mix(in_srgb,#dc2626_18%,transparent)] [&>span]:relative [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5';

/** Sello «VALIDADO»: rectangular, doble filo y un leve giro (transform, para que la caída lo reemplace). */
export const SELLO = 'inline-flex flex-col items-center gap-0.75 text-[var(--st)] opacity-85';
export const SELLO_TONO = {
  acento: '[--st:var(--ck-acc)]',
  ok: '[--st:var(--color-tl-ok)]',
  peligro: '[--st:var(--color-tl-danger)]',
} as const;
export const SELLO_S =
  'inline-flex items-center gap-1.5 rounded-[7px] border-2 border-current px-3.25 py-[.28rem] [font:800_.82rem/1_system-ui,sans-serif] tracking-[.14em] shadow-[inset_0_0_0_1px_var(--ck-card),inset_0_0_0_2px_currentColor] [transform:rotate(-4deg)]';
export const SELLO_F = 'text-pz-64 font-semibold tracking-[.02em] text-muted-foreground';

/** Barra de progreso viva */
export const BARRA_P = 'h-[10px] overflow-hidden rounded-full bg-hondo shadow-hondo';
export const BARRA_I =
  'block h-full rounded-[inherit] animable:transition-[width] animable:duration-450 animable:ease-suave';
export const BARRA_VIVA =
  'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--ck-acc)_55%,#fff),var(--ck-acc),color-mix(in_srgb,var(--ck-acc)_55%,#fff))] bg-size-[200%_100%] animable:animate-corre';
export const BARRA_PIE =
  'flex justify-between gap-2 text-pz-74 text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums';

/** Flujo del paciente: data-e = ok (hecho) u on (paso actual) en cada nodo. */
export const FLUJO_N = 'group/fl flex min-w-0 flex-[1_1_0] items-start first:flex-none';
export const FLUJO_C =
  'mt-[calc(1rem-1.5px)] h-[3px] flex-1 overflow-hidden rounded-graf-3 bg-border max-[30rem]:mt-[calc(.85rem-1.5px)]';
export const FLUJO_B =
  'block h-full origin-left scale-x-0 bg-marca animable:transition-transform animable:duration-500 animable:ease-suave group-data-[e=ok]/fl:scale-x-100 group-data-[e=on]/fl:scale-x-100';
export const FLUJO_P =
  'grid w-[4.4rem] flex-none justify-items-center gap-1.25 text-center text-pz-68 font-bold text-muted-foreground group-data-[e=on]/fl:text-foreground max-[30rem]:w-[3.4rem] max-[30rem]:text-[.6rem]';
export const FLUJO_I =
  'grid size-8 place-items-center rounded-full border-2 border-border bg-hondo text-pz-78 not-italic animable:transition-colors animable:duration-300 animable:ease-suave max-[30rem]:size-[1.7rem] group-data-[e=ok]/fl:border-transparent group-data-[e=ok]/fl:bg-primary group-data-[e=ok]/fl:text-primary-foreground group-data-[e=on]/fl:border-marca group-data-[e=on]/fl:bg-card group-data-[e=on]/fl:text-foreground animable:group-data-[e=on]/fl:animate-late';

/** Campo que valida en vivo */
export const VALIDA_I =
  'absolute top-1/2 right-[.7rem] grid size-5 -translate-y-1/2 place-items-center rounded-full text-white [&_.crm-ico]:size-3.25';

/** Fuerza de la contraseña */
export const FUERZA_I = 'h-[5px] rounded-graf-3 bg-hondo animable:transition-[background-color] animable:duration-250';
export const FUERZA_ON: Record<number, string> = {
  1: 'bg-tl-danger',
  2: 'bg-tl-warn',
  3: 'bg-tl-ambar',
  4: 'bg-tl-ok',
};

/** Insignia verificado e indicador en vivo */
export const VERIF =
  'inline-flex items-center gap-[.45rem] rounded-full border border-[color-mix(in_srgb,#059669_40%,var(--ck-line))] bg-[color-mix(in_srgb,#059669_9%,var(--ck-card))] py-[.3rem] pr-3 pl-[.35rem] text-pz-78 font-bold text-tl-ok';
export const VERIF_I =
  'relative grid size-[1.3rem] place-items-center rounded-full bg-tl-ok text-white after:absolute after:-inset-[4px] after:rounded-full after:border-2 after:border-tl-ok after:opacity-0 animable:after:animate-onda [&_.crm-ico]:size-3';
export const VIVO_I =
  'relative size-[9px] rounded-full after:absolute after:inset-0 after:rounded-[inherit] after:bg-inherit';
