/**
 * Clases del editor de collage y del Layout libre en Tailwind (twm-pacs-b, decisión 8: sin cambio visual). Lo que una
 * clase no alcanza está en estilos/tokens-pacs-collage.css.
 */
export const REJILLA = 'grid collage-rejilla gap-4 [&_h4]:m-0 [&_h4]:mb-2 [&_h4]:flex [&_h4]:items-baseline [&_h4]:gap-2 [&_h4]:text-xs [&_h4]:tracking-wider [&_h4]:text-muted-foreground [&_h4]:uppercase';
export const PANEL = 'collage-panel flex flex-col gap-4 overflow-auto pr-1';
export const COLUMNA = 'flex min-w-0 flex-col gap-2';
export const ESTADO = 'mr-auto text-xs text-muted-foreground tabular-nums';
export const MINI = 'relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-md border-2 border-transparent bg-visor p-0 text-visor-tenue hover:border-primary/50 [&_img]:size-full [&_img]:object-cover [&_img]:opacity-55 [&_img]:transition-opacity motion-reduce:[&_img]:transition-none';
export const MINI_ON = 'border-primary [&_img]:opacity-100';
export const NUMERO = 'grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-2xs font-bold text-primary-foreground';
export const ORDEN = 'm-0 flex list-none flex-col gap-1 p-0';
export const ORDEN_FILA = 'flex cursor-grab items-center gap-1.5 rounded-md border border-border bg-muted px-1.5 py-1 text-xs [&_.ck-iconbtn]:size-7';
export const CONTROLES = 'ck-apilado [&>section]:flex [&>section]:flex-col [&>section]:gap-2 [&>section]:border-t [&>section]:border-dashed [&>section]:border-border [&>section]:pt-3 [&_.ck-alt]:flex [&_.ck-alt]:w-full [&_.ck-alt>button]:flex-1 [&_.ck-alt>button]:justify-center';
export const REJ_ESTILOS = 'grid grid-cols-2 gap-1.5 max-lg:grid-cols-3 max-sm:grid-cols-2';
export const ESTILO = 'grid cursor-pointer justify-items-center gap-1 rounded-lg border border-border bg-muted px-1 py-2 text-center text-2xs text-muted-foreground hover:border-primary/50 aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:text-foreground [&_b]:text-foreground';
export const RANGO = 'flex flex-col gap-1 text-xs text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums';
export const COLOR = 'flex items-center justify-between gap-2 text-xs text-muted-foreground [&_input]:h-7 [&_input]:w-10 [&_input]:rounded-sm [&_input]:border [&_input]:border-border [&_input]:bg-transparent [&_input]:p-0';
export const HOJA = 'relative mx-auto overflow-hidden rounded-sm bg-white shadow-lg ring-1 ring-border';
export const MENSAJE = 'absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm text-muted-foreground';
export const CAPA = 'absolute inset-0 touch-none';
export const ITEM = 'absolute origin-center cursor-grab rounded-sm border-2 border-transparent bg-transparent p-0 transition-shadow outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none';
export const BARRA = 'flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted p-2';
export const BOTON = 'inline-grid size-9 cursor-pointer place-items-center rounded-md border border-border bg-card text-foreground outline-none hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 pointer-coarse:size-12 [&>svg]:size-4';
export const BOTON_ON = 'border-primary bg-primary text-primary-foreground';
export const AYUDA = 'basis-full text-2xs text-muted-foreground';
export const NOTA = 'm-0 flex items-center gap-2 text-xs text-muted-foreground';
