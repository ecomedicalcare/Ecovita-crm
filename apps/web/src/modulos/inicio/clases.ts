/**
 * Clases de Tailwind del Dashboard (plan CSS propio, fase C, ronda C-dsh1): cabecera, período y «Ver como».
 * Un solo lugar para que las tandas que vienen (C-dsh2 y C-dsh3) usen las mismas.
 * R7: el acento no pinta texto ni íconos; va en rellenos e indicadores.
 */

/** Cabecera: se desplaza con el contenido en todos los tamaños (Carlos, 30-nov). */
export const CAB = 'relative grid gap-2.5 pt-3 pb-3';

/** Fila de la cabecera (saludo y acciones, o período y rango personalizado). */
export const CAB_FILA = 'flex min-w-0 flex-wrap items-center gap-3';

/** Saludo: el único h1 de la página. */
export const HOLA = 'm-0 text-xl font-extrabold tracking-tight text-balance text-foreground md:text-2xl';

/** Línea de datos bajo el saludo: perfil, lema, fecha y «Actualizado hace…». */
export const META = 'mt-1 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground';

/** Chip del perfil: relleno del acento suave y letra de lectura (R7). */
export const PERFIL =
  'inline-flex items-center gap-1 rounded-full bg-primary/12 px-2 py-0.5 font-bold text-foreground [&_svg]:size-3.5';

/** «Ver como»: etiqueta, pestañas y nota. */
export const VER_COMO = 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2';
export const VER_COMO_ETQ = 'inline-flex items-center gap-1 text-xs font-bold text-muted-foreground [&_svg]:size-4';

/* ── C-dsh2: secciones, tarjetas, Hoy, mapa de calor, Explorar y Tus módulos ── */

/** Título de sección (Lo urgente, Explorar, Tus módulos) con su contador; el ícono va en gris (R7). */
export const SEC_T =
  'm-0 mb-2.5 flex items-center gap-2 text-base font-extrabold text-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground [&_small]:min-w-5.5 [&_small]:rounded-full [&_small]:bg-primary/12 [&_small]:px-2 [&_small]:py-px [&_small]:text-center [&_small]:text-xs';

/** Tarjeta con cabecera de ícono, título y herramientas (Hoy, e-CF). */
export const TARJETA = 'grid min-w-0 gap-3 p-4';
export const TARJETA_CAB = 'flex min-w-0 flex-wrap items-center gap-3';
export const TARJETA_ICO = 'grid size-9 flex-none place-items-center rounded-xl bg-primary/12 text-foreground [&_svg]:size-4.5';
export const TARJETA_TIT =
  'min-w-0 flex-1 basis-40 [&_h3]:m-0 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-foreground [&_p]:mt-0.5 [&_p]:mb-0 [&_p]:text-xs [&_p]:text-muted-foreground';

/** Aviso corto de «no hay datos» dentro de una tarjeta. */
export const VACIO = 'm-0 flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4 [&_svg]:flex-none';

/** Pulso: KPIs que se acomodan solos. */
export const PULSO = 'grid grid-cols-pulso gap-3';
/** Gráfica principal + Hoy. */
export const PRINCIPAL = 'grid grid-cols-principal items-start gap-3.5';

/** Una cita en «Hoy» o en «Mañana: llamar primero». */
export const CITA =
  'grid min-h-12 w-full grid-cols-cita items-center gap-2.5 rounded-xl border-0 bg-transparent px-2 py-2 text-left text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring enabled:cursor-pointer enabled:hover:bg-muted [&>b]:grid [&>b]:text-sm [&>b]:leading-tight [&>b]:whitespace-nowrap [&>b]:tabular-nums [&>b_small]:text-2xs [&>b_small]:font-semibold [&>b_small]:text-muted-foreground';
export const CITA_T =
  'grid min-w-0 [&>*]:truncate [&_strong]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground';

/** Píldora de estado de una cita (colores semánticos, letra legible en claro y oscuro). */
const EST = 'rounded-full px-2 py-0.5 text-2xs font-bold capitalize pildora-cita';
export const estadoCita = (e: string) =>
  `${EST} ${
    e === 'alto' ? 'bg-destructive/12 text-destructive-texto'
    : e === 'pendiente' ? 'bg-aviso/12 text-aviso-texto'
    : e === 'en-sala' ? 'bg-ok/12 text-ok-texto'
    : 'bg-info/12 text-info-texto'
  }`;

/** Lectura rápida del mapa de calor. */
export const LECTURA =
  'grid min-w-0 content-start gap-3 px-4 py-4 [&_h3]:m-0 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-1.5 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-foreground [&_h3_svg]:size-4 [&_h3_svg]:text-muted-foreground';
export const LECTURA_FILA =
  'grid grid-cols-lectura items-center gap-2.5 [&>svg]:size-8 [&>svg]:rounded-lg [&>svg]:bg-primary/12 [&>svg]:p-2 [&>svg]:text-foreground [&>span]:grid [&>span]:min-w-0 [&_small]:text-2xs [&_small]:text-muted-foreground [&_b]:text-base [&_b]:text-foreground [&_em]:text-xs [&_em]:not-italic [&_em]:text-muted-foreground';

/** Tarjetas de Explorar y Tus módulos. */
export const MINI =
  'grid min-w-0 content-start gap-2.5 px-4 py-4 [&_h3]:m-0 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-2 [&_h3]:text-sm [&_h3]:font-extrabold [&_h3]:text-foreground [&_h3_svg]:size-4 [&_h3_svg]:text-muted-foreground';

/** Frase de estado: tarjeta suave del acento con su ícono relleno y la acción. */
export const FRASE =
  'flex flex-wrap items-center gap-3.5 rounded-2xl border border-primary/25 bg-primary/8 px-4 py-3.5 [&>p]:m-0 [&>p]:max-w-160 [&>p]:flex-1 [&>p]:basis-72 [&>p]:text-sm [&>p]:leading-normal [&>p]:text-foreground [&>p_span]:text-muted-foreground';
export const FRASE_ICO =
  'grid size-8.5 flex-none place-items-center rounded-xl bg-primary bg-degradado text-primary-foreground [&_svg]:size-4';

/** «Lo urgente»: fila deslizable de alertas; cada una con el color de su nivel. */
export const COLA = 'm-0 flex list-none snap-x snap-proximity gap-2 overflow-x-auto p-0.5 scroll-oculto [&>li]:max-w-full [&>li]:flex-none [&>li]:snap-start';
const URG =
  'inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-2xl border bg-card px-3 py-2 text-sm text-foreground transition duration-200 ease-rebote hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring animable:hover:-translate-y-px [&>svg]:size-4 [&>svg]:flex-none [&>svg:last-child]:size-3.5 [&>svg:last-child]:text-muted-foreground [&_b]:tabular-nums [&>span]:grid [&>span]:min-w-0 [&>span]:text-left [&>span]:leading-tight [&_small]:truncate [&_small]:text-2xs [&_small]:font-medium [&_small]:text-muted-foreground';
export const urgente = (nivel: 'danger' | 'warning' | 'info') =>
  `${URG} ${
    nivel === 'danger' ? 'border-destructive/30 [&>svg:first-child]:text-destructive [&_b]:text-destructive-texto'
    : nivel === 'warning' ? 'border-aviso/30 [&>svg:first-child]:text-aviso [&_b]:text-aviso-texto'
    : 'border-info/30 [&>svg:first-child]:text-info [&_b]:text-info-texto'
  }`;

/** «Hoy»: cifras en línea (sin cajas dentro de la tarjeta, UI #13). */
export const HOY_CIFRAS =
  'grid grid-cols-cifras-hoy gap-2 [&>div]:grid [&>div]:min-w-0 [&>div]:gap-0.5 [&>div]:border-s-2 [&>div]:border-border [&>div]:px-2.5 [&>div]:py-1 [&_b]:text-lg [&_b]:font-extrabold [&_b]:text-foreground [&_b]:tabular-nums [&_b]:wrap-anywhere [&_span]:text-2xs [&_span]:text-muted-foreground [&_em]:block [&_em]:font-bold [&_em]:not-italic';
export const SUBE = 'text-ok-texto', BAJA = 'text-destructive-texto';

/** Bullet chart de la meta: rangos detrás, la barra del valor y la marca de la meta. */
export const BALA_PISTA =
  'relative h-3.5 overflow-hidden rounded-md bg-destructive/16 [&>i]:absolute [&>i]:inset-y-0 [&>i]:left-0 [&>b]:absolute [&>b]:inset-y-1 [&>b]:left-0 [&>b]:rounded-sm [&>b]:bg-foreground [&>em]:absolute [&>em]:inset-y-px [&>em]:-ml-0.5 [&>em]:w-0.75 [&>em]:rounded-xs [&>em]:bg-primary';

/** Cuentas y saldos: cada cuenta en su línea con su barra, sin cajas dentro de la tarjeta. */
export const CUENTAS =
  'm-0 grid list-none p-0 [&>li]:grid [&>li]:grid-cols-cuenta [&>li]:items-center [&>li]:gap-x-2 [&>li]:gap-y-0.5 [&>li]:border-b [&>li]:border-border [&>li]:py-2 [&>li]:text-sm [&_li>svg]:size-4 [&_li>svg]:text-muted-foreground [&_li>span]:grid [&_li>span]:min-w-0 [&_li>span]:wrap-anywhere [&_small]:text-2xs [&_small]:text-muted-foreground [&_b]:whitespace-nowrap [&_b]:tabular-nums [&_i]:col-span-2 [&_i]:col-start-2 [&_i]:h-1 [&_i]:rounded-xs [&_i]:barra-cuenta [&>li:last-child]:grid-cols-contenido-accion [&>li:last-child]:border-b-0 [&>li:last-child]:font-extrabold';

/** Tus módulos: tarjeta-botón con el enlace ↗ aparte (sin botones anidados). */
export const MOD =
  'grid w-full content-start gap-2 py-3.5 pr-12 pl-4 text-left text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
export const MOD_CAB = 'flex items-center gap-2 text-sm [&_svg]:size-4 [&_svg]:text-muted-foreground';
export const MOD_V =
  'flex flex-wrap items-baseline gap-x-2 [&_b]:text-2xl [&_b]:font-extrabold [&_b]:whitespace-nowrap [&_b]:tabular-nums [&_small]:text-xs [&_small]:text-muted-foreground';
export const MOD_RESTO =
  'grid gap-1 text-xs text-muted-foreground [&>span]:flex [&>span]:items-baseline [&>span]:justify-between [&>span]:gap-2 [&_b]:whitespace-nowrap [&_b]:text-foreground [&_b]:tabular-nums';
export const MOD_KPIS =
  'm-0 grid list-none gap-1.5 p-0 [&>li]:grid [&>li]:grid-cols-kpi-mod [&>li]:items-center [&>li]:gap-2 [&>li]:rounded-lg [&>li]:bg-muted [&>li]:px-2.5 [&>li]:py-2 [&>li]:text-sm [&>li]:text-foreground [&_li>svg]:size-4 [&_li>svg]:text-muted-foreground [&_b]:tabular-nums [&_small]:text-2xs [&_small]:font-bold';

/* ── C-dsh3: página, estados, e-CF, Mi panel y Panel principal ── */

/** Página y panel: cada bloque nunca más ancho que la pantalla; al imprimir no salen los controles. */
export const PAGINA = 'pagina-panel grid min-w-0 content-start gap-1.5';
export const PANEL =
  'grid min-w-0 gap-4.5 pt-1.5 [&>*]:max-w-full [&>*]:min-w-0 [&>.ck-dock]:justify-self-start print:[&_.ck-conm]:hidden print:[&_.ck-dock]:hidden';
export const DIAG =
  'mt-1.5 mb-0 text-xs text-muted-foreground [&_summary]:cursor-pointer [&_summary]:font-bold [&_ul]:mt-1 [&_ul]:mb-0 [&_ul]:pl-4.5';

/** Fallo de un bloque, con su «Reintentar». */
export const FALLO =
  'flex flex-wrap items-center gap-3 px-4 py-3.5 text-foreground [&>svg]:size-5 [&>svg]:text-aviso [&>div]:grid [&>div]:flex-1 [&>div]:basis-48 [&_small]:text-xs [&_small]:text-muted-foreground';

/** e-CF: 5 cifras con el color de su estado, sin cajas dentro de la tarjeta. */
export const ECF_AVISO =
  'm-0 flex items-start gap-2 rounded-lg bg-aviso/12 px-3 py-2 text-sm text-aviso-texto [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:flex-none';
export const ECF_CIFRAS = 'm-0 grid grid-cols-cifras-ecf list-none gap-1 p-0';
const ECF_CIFRA =
  'grid grid-cols-ecf items-center gap-x-2 border-s-3 px-2.5 py-1.5 [&_svg]:row-span-2 [&_svg]:size-4.5 [&_b]:text-2xl [&_b]:leading-tight [&_b]:font-extrabold [&_b]:tabular-nums [&_span]:text-xs [&_span]:text-muted-foreground';
export const cifraEcf = (t: 'ok' | 'info' | 'warn' | 'danger' | 'muted') =>
  `${ECF_CIFRA} ${
    t === 'ok' ? 'border-ok [&_svg]:text-ok'
    : t === 'info' ? 'border-info [&_svg]:text-info'
    : t === 'warn' ? 'border-aviso [&_svg]:text-aviso'
    : t === 'danger' ? 'border-destructive [&_svg]:text-destructive'
    : 'border-muted-foreground [&_svg]:text-muted-foreground'
  }`;
export const ECF_PIE = 'm-0 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums';

/** Listas de «Mi panel» y de «Panel principal»: una fila por sección; las ocultas o sin permiso, en gris. */
export const LISTA_PANEL = 'mt-2 mb-1.5 grid list-none gap-1 p-0';
const FILA_PANEL =
  'grid min-h-10 fila-panel items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5 text-sm [&>svg]:size-4 [&>svg]:text-muted-foreground [&>em]:inline-flex [&>em]:items-center [&>em]:gap-1 [&>em]:text-right [&>em]:text-xs [&>em]:font-bold [&>em]:not-italic [&>em_svg]:size-3.5';
export const filaPanel = (si: boolean) =>
  `${FILA_PANEL} ${si ? 'text-foreground [&>em]:text-ok-texto' : 'text-muted-foreground [&>em]:text-aviso-texto'}`;
export const NOTA_PANEL = 'block max-w-prose text-xs text-muted-foreground';
export const PIE_PANEL = 'flex flex-wrap items-center gap-2.5 [&_small]:text-xs [&_small]:text-muted-foreground';
/** Acciones de cada fila de «Mi panel» (subir, bajar, fijar, mostrar). */
export const ACC_PANEL = 'inline-flex items-center gap-1 [&_.ck-iconbtn]:size-8';
