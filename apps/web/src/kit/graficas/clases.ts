/**
 * Clases de las gráficas del kit, con Tailwind y los tokens de estilos/tokens-graficas.css. Antes eran
 * kit/estilos/20-graficas.css (hilo «Pasar el CSS viejo a Tailwind», 28-dic-2026). Los nombres ck-* que quedan junto a
 * las clases no tienen CSS: los buscan otros módulos (Inicio, la TV del panel, la foto de la gráfica).
 */
import { cn } from '@/lib/utils';

export const SR = 'sr-only';
export const CHART = 'ck-chart relative w-full min-w-0';
export const CONM = 'inline-flex items-center gap-1.5';
/** Caja de las barras y del mapa de calor (ck-barras / ck-calor3d). */
export const CAJA = 'relative min-w-0';
export const SVG =
  'ck-graf__svg block h-auto w-full touch-pan-y overflow-visible focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca';

export const guia = (tres: boolean) => cn('stroke-border stroke-1', tres && 'opacity-50');
export const EJE = 'fill-muted-foreground text-graf-eje font-semibold';
export const EJE_HALO = cn(EJE, 'stroke-card stroke-4 [paint-order:stroke] [stroke-linejoin:round]');
export const PISO = 'fill-muted stroke-border';
export const HIT = 'cursor-pointer fill-transparent';
export const PROM = 'stroke-muted-foreground stroke-1 [stroke-dasharray:3_3]';
export const META = 'stroke-ok stroke-[1.4] [stroke-dasharray:6_4]';
const ROT = 'stroke-card stroke-4 text-graf-eje [paint-order:stroke] [stroke-linejoin:round]';
export const ROT_PROM = cn(ROT, 'fill-muted-foreground font-bold');
export const ROT_ESCALA = cn(ROT, 'fill-muted-foreground font-semibold');
export const ROT_META = cn(ROT, 'fill-graf-meta-claro font-bold dark:fill-ok');

/** Grupo de una barra (data-marcada: elegida o pico) dentro del grupo de la ronda (data-crece al repetir el período). */
export const RONDA = 'group/ronda';
export const BARRA = 'ck-barra group/barra';
/** Lo que crece al repetir el período; --k (índice de la barra) lo escalona. */
const CRECE =
  'origin-bottom [transform-box:fill-box] animable:group-data-crece/ronda:animate-graf-crece animable:group-data-crece/ronda:[animation-delay:calc(var(--k,0)*45ms)]';
export const BARRA_R = cn(CRECE, 'fill-graf-barra transition-[fill] duration-180 ease-suave group-data-marcada/barra:fill-marca');
export const FANTASMA = 'fill-graf-fantasma stroke-graf-fantasma-borde stroke-1';
export const NOTA = 'fill-card stroke-aviso stroke-[2.2]';
export const MARCA = 'fill-info';
export const REPETIR = 'ck-barras__rep absolute top-0 right-0 opacity-75 hover:opacity-100 focus-visible:opacity-100';

export const PRISMA = CRECE;
export const prismaFrente = (fantasma: boolean) =>
  fantasma ? 'fill-prisma-fantasma' : 'fill-prisma-frente group-data-marcada/barra:fill-marca';
export const prismaLado = (fantasma: boolean) => (fantasma ? 'fill-prisma-fantasma' : 'fill-prisma-lado');
export const prismaTapa = (fantasma: boolean) => (fantasma ? 'fill-prisma-fantasma-tapa' : 'fill-prisma-tapa');

/** Línea (2D) */
export const LINEA = 'fill-none stroke-marca stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]';
export const LINEA_PREV = 'fill-none stroke-muted-foreground stroke-[1.5] opacity-70 [stroke-dasharray:4_4]';
export const LINEA_P = 'fill-card stroke-marca stroke-2';

/** «Ver como tabla» */
export const TABLA =
  'max-h-graf-tabla overflow-auto rounded-graf-12 border border-border [scrollbar-width:thin] [&_table]:w-full [&_table]:border-collapse [&_table]:text-graf-tabla [&_table]:text-foreground [&_td]:border-b [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:text-right [&_td]:tabular-nums [&_td:first-child]:text-left [&_th]:border-b [&_th]:border-border [&_th]:px-3 [&_th]:py-2 [&_th]:text-right [&_th]:tabular-nums [&_th:first-child]:text-left [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:bg-card [&_thead_th]:text-graf-sm [&_thead_th]:tracking-wider [&_thead_th]:text-muted-foreground [&_thead_th]:uppercase';

/** Mapa de calor 2D */
export const CALOR = 'ck-calor relative grid max-w-216 min-w-0 gap-g4 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca';
export const CALOR3D = 'ck-calor3d relative min-w-0 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca [&_.ck-graf__svg]:mx-auto [&_.ck-graf__svg]:w-auto [&_.ck-graf__svg]:max-w-full';
export const CALOR3D_CARGA = 'mx-auto aspect-2/1 max-w-152 rounded-graf-12 bg-muted';
export const calorFila = (cab: boolean) =>
  cn(
    'grid grid-cols-calor items-center gap-g4 [&>span:first-child]:text-graf-xs [&>span:first-child]:font-bold [&>span:first-child]:text-muted-foreground',
    cab && '[&>span]:text-center [&>span]:text-graf-xs [&>span]:font-bold [&>span]:whitespace-nowrap [&>span]:text-muted-foreground',
  );
export const celda = (cero: boolean, on: boolean, fuerte: boolean) =>
  cn(
    'grid h-graf-celda cursor-pointer place-items-center rounded-graf-5 text-graf-2xs font-bold text-foreground tabular-nums transition-transform duration-150 ease-suave motion-reduce:transition-none',
    cero ? 'bg-muted shadow-[inset_0_0_0_1px_var(--ck-line)]' : 'bg-calor',
    on && 'scale-106 outline-2 outline-offset-1 outline-foreground',
    fuerte && 'dark:text-background',
  );
export const CALOR_LEY = 'mt-2.5 flex items-center justify-end gap-g4 text-graf-xs text-muted-foreground [&_i]:h-g12 [&_i]:w-g16 [&_i]:rounded-graf-3 [&_i]:bg-calor';

/** Mapa de calor 3D (celdas isométricas) */
export const ISO = 'cursor-pointer';
export const isoTapa = (cero: boolean, on: boolean) =>
  cn(cero ? 'fill-muted stroke-border' : 'fill-iso-tapa stroke-card', on ? 'stroke-foreground stroke-[1.6]' : 'stroke-[.6]');
export const ISO_IZQ = 'fill-iso-izq';
export const ISO_DER = 'fill-iso-der';

/** Tarjeta de gráfica */
export const GRAFCARD = 'ck-grafcard grid min-w-0 gap-3 px-4.5 pt-4 pb-4.5';
export const GRAFCARD_CAB = 'flex min-w-0 flex-wrap items-center gap-2.75';
export const GRAFCARD_ICO =
  'grid size-8.75 flex-none place-items-center rounded-graf-12 bg-grafcard-ico text-foreground [&_.crm-ico]:size-4.5';
export const GRAFCARD_TIT =
  'min-w-0 flex-[1_1_10rem] [&_h3]:m-0 [&_h3]:text-graf-titulo [&_h3]:font-extrabold [&_h3]:text-foreground [&_p]:mt-0.5 [&_p]:mb-0 [&_p]:text-graf-md [&_p]:text-muted-foreground';
export const GRAFCARD_HER = 'flex flex-wrap items-center gap-1.5';

/** Adaptador de Chart.js y barras horizontales */
export const GRAFBARRAS = 'ck-grafbarras relative grid min-w-0 gap-1.5';
export const GRAFBARRAS_HER = 'flex justify-end';
export const HBARRAS =
  'relative grid min-w-0 gap-1.5 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca';
export const hbarrasFila = (on: boolean) =>
  cn(
    'grid cursor-pointer grid-cols-hbarras items-center gap-2.5 rounded-md px-1 py-0.5 text-graf-lg text-foreground [&>b]:text-graf-md [&>b]:tabular-nums',
    on && 'bg-muted',
  );
export const HBARRAS_L = 'truncate';
export const hbarrasPista = (apilada: boolean) =>
  cn(
    'flex min-w-0 [&_i]:block [&_i]:w-[calc(var(--w)*100%)]',
    apilada ? 'h-g12 flex-row gap-0 overflow-hidden rounded-graf-6 bg-muted [&_i]:h-full [&_i]:rounded-none' : 'flex-col gap-g3 [&_i]:h-g10 [&_i]:rounded-graf-5',
  );

/** Leyenda de BarrasSeries */
export const LEYENDA =
  'm-0 mt-1.5 flex list-none flex-wrap justify-center gap-x-3.5 gap-y-1 p-0 text-graf text-muted-foreground [&_li]:inline-flex [&_li]:items-center [&_li]:gap-1.5';
export const leyendaMarca = (linea: boolean) => (linea ? 'h-g3 w-g10 rounded-graf-2' : 'size-g10 rounded-graf-3');

/** Burbuja de estado (mini ventana emergente oscura, igual en claro y oscuro). --flecha: dónde va el pico. */
export const burbuja = (abajo: boolean) =>
  cn(
    'fixed z-9800 w-[min(17rem,calc(100vw-16px))] rounded-burb border border-burb-borde bg-burb px-3 pt-2.75 pb-3 text-left text-burb-texto shadow-burb animable:animate-burb dark:border-burb-borde-oscuro dark:bg-burb-oscuro',
    "after:absolute after:left-(--flecha,50%) after:-ml-g6 after:size-g12 after:rotate-45 after:rounded-graf-2 after:bg-inherit after:content-['']",
    abajo ? 'after:-top-g6' : 'after:-bottom-g6',
  );
export const BURB_CAB = 'flex items-center gap-2';
export const BURB_ETQ = 'text-graf font-bold text-burb-tenue';
export const BURB_PICO =
  'inline-flex items-center gap-1 rounded-full bg-burb-pico px-2 py-0.25 text-graf-2xs font-extrabold text-white [&_.crm-ico]:size-3';
const FOCO_BURB = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white';
export const BURB_X = cn(
  '-m-g4 ml-auto grid size-g28 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-burb-tenue [&_.crm-ico]:size-3.5',
  FOCO_BURB,
);
export const BURB_VAL =
  'mt-1 mb-2 grid gap-0.5 [&_b]:text-graf-valor [&_b]:font-extrabold [&_b]:tracking-[-.01em] [&_b]:tabular-nums [&_span]:text-graf [&_span]:leading-[1.35] [&_span]:text-burb-tenue';
export const burbNota = (anot: boolean) =>
  cn(
    'mt-0 mb-2 flex gap-1.5 rounded-md px-2 py-1.5 text-graf-sm leading-[1.4] [&_.crm-ico]:mt-0.5 [&_.crm-ico]:size-3.5 [&_.crm-ico]:flex-none',
    anot ? 'bg-burb-anot-fondo text-burb-anot' : 'bg-burb-nota-fondo text-burb-nota',
  );
export const BURB_DES =
  'mt-0 mb-2 grid list-none gap-1 p-0 [&_li]:grid [&_li]:grid-cols-burb-fila [&_li]:items-center [&_li]:gap-2 [&_li]:text-graf [&_li]:text-burb-fila [&_span]:truncate [&_b]:text-right [&_b]:tabular-nums [&_i]:h-g6 [&_i]:rounded-graf-3 [&_i]:bg-[linear-gradient(90deg,var(--ck-acc)_calc(var(--w)*100%),rgb(255_255_255/.1)_0)]';
export const BURB_PIE = 'flex items-center justify-between gap-2 border-t border-burb-linea pt-2';
export const BURB_ACC = cn(
  'ml-auto inline-flex min-h-g32 cursor-pointer items-center gap-1 rounded-md border-0 bg-burb-linea px-2 py-1 font-[inherit] text-graf font-bold text-white [&_.crm-ico]:size-3',
  FOCO_BURB,
);
