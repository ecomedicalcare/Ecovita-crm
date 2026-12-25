import { cn } from '@/lib/utils';

/**
 * Clases de la pantalla de turnos (/tv). Tamaños fluidos, colores y efectos en estilos/tokens-agenda-tv*.css; aquí
 * solo se acomoda. «tv-marca» queda como gancho del telón (telonAbrir).
 */
export const TV = {
  raiz: (sinCursor: boolean) => cn('pantalla-tv', sinCursor && 'sin-cursor'),
  error: 'pantalla-tv grid place-items-center',
  errorCaja:
    'flex max-w-160 flex-col gap-4 p-12 text-center [&>b]:text-tv-titulo [&>span]:text-tv-vacio [&>span]:text-tv-tenue',
  fondo: 'fondo-tv',
  apagado: (cerrado: boolean) => cn(cerrado && 'tv-apagado'),
  cab: 'relative flex items-start justify-between gap-8 p-tv-cab max-tv:flex-col-reverse',
  marca: 'tv-marca flex items-center marca-tv-fila',
  marcaNombre: 'text-tv-marca font-bold tracking-tight text-tv-tenue',
  titulo: 'm-0 text-tv-titulo font-extrabold tracking-tighter titulo-tv',
  mensaje: 'mt-tv-sub mb-0 text-tv-sub text-tv-tenue',
  reloj: 'flex-none text-right max-tv:text-left',
  hora: 'block text-tv-reloj font-extrabold tracking-tighter tabular-nums',
  dosPuntos: 'not-italic parpadeo-tv',
  ampm: 'ampm-tv font-bold tracking-wide text-tv-tenue',
  fecha: 'block text-tv-fecha text-tv-tenue first-letter:uppercase',
  main: 'relative grid min-h-0 flex-1 grid-cols-tv gap-tv p-tv-main',
  sec: (atencion: boolean) => cn('tv-sec', atencion && 'tv-sec-atencion'),
  h2: 'm-0 mb-tv-h2 flex items-center gap-3 text-tv-h2 font-bold tracking-tight',
  punto: 'punto-tv',
  contador: 'ml-auto rounded-full font-bold not-italic tabular-nums contador-tv',
  lista: 'm-0 flex min-h-0 list-none flex-col gap-tv-lista p-0',
  vacio: 'my-auto text-center text-tv-vacio text-tv-tenue',
  mas: 'mt-tv-sub text-center text-tv-vacio text-tv-tenue',
  pie: 'relative flex items-center justify-between gap-4 p-tv-pie text-tv-pie text-tv-tenue [&>span]:inline-flex [&>span]:items-center [&>span]:gap-tv-pie',
  luz: 'luz-tv',
  cerrado:
    'pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-tv-cerrado text-center [&>b]:text-tv-cerrado [&>b]:font-extrabold [&>b]:tracking-tight',
  cerradoAbre: 'text-tv-abre text-tv-acento-claro',
};

export const FILA = {
  li: (o: { atencion: boolean; reciente: boolean; nuevo: boolean }) =>
    cn('fila-tv', o.atencion && 'fila-tv-atencion', o.reciente && 'fila-tv-reciente', o.nuevo && 'animate-tv-pop'),
  turno: 'flex-none text-center font-extrabold text-white tabular-nums turno-tv',
  dato: 'flex min-w-0 flex-1 flex-col',
  nombre: (reciente: boolean) =>
    cn('truncate font-extrabold tracking-tight', reciente ? 'text-tv-nombre-grande' : 'text-tv-nombre'),
  detalle: 'mt-tv-detalle truncate text-tv-detalle text-tv-tenue',
  min: 'ml-auto flex-none text-tv-min font-semibold text-tv-tenue tabular-nums [&>b]:min-tv-cifra [&>b]:text-tv-texto',
  pulso: 'pulso-tv',
};

export const AVISO = {
  raiz: (ver: boolean) =>
    cn(
      'aviso-tv absolute inset-0 z-50 grid place-items-center overflow-hidden p-tv-aviso text-center',
      ver && 'is-ver',
    ),
  ondas: 'pointer-events-none absolute top-tv-ondas left-1/2',
  onda: 'aviso-tv__onda',
  caja: 'aviso-tv__caja relative flex max-w-tv flex-col items-center gap-tv-aviso',
  etiqueta: 'text-tv-etiqueta font-extrabold text-tv-lila uppercase',
  turno: (prueba: boolean) =>
    cn('aviso-tv__tn ico-em font-black tracking-tighter text-white tabular-nums', prueba ? 'text-tv-prueba' : 'text-tv-turno'),
  nombre: 'max-w-tv text-tv-llamado font-extrabold tracking-tight wrap-anywhere',
  destino: 'text-tv-destino font-bold text-tv-lila-claro',
  estudio: 'text-tv-estudio text-tv-tenue',
};

export const ACTIVAR = {
  raiz: 'absolute inset-0 z-60 grid cursor-pointer place-items-center velo-tv',
  caja: 'flex max-w-tv-caja flex-col items-center gap-4.5 rounded-isla text-center caja-tv',
  campana: 'ico-em text-tv-campana',
  pregunta: 'text-tv-pregunta tracking-tight',
  ayuda: 'max-w-184 text-tv-ayuda text-tv-tenue',
  si: 'cursor-pointer rounded-full border-0 font-extrabold text-white boton-tv',
  no: 'cursor-pointer rounded-full border-0 bg-transparent p-tv-omitir text-tv-omitir font-semibold text-tv-tenue outline-none focus-visible:bg-white/6 focus-visible:text-tv-texto hover:bg-white/6 hover:text-tv-texto',
};

/** Ventana «Pantalla para la sala» (enlace, QR y acciones), con el kit. Nota y pasos en neutro (R7). */
export const COMP = {
  raiz: 'flex flex-col gap-4',
  txt: 'm-0 leading-relaxed text-muted-foreground',
  acc: 'flex flex-wrap gap-2',
  fila: 'grid grid-cols-qr items-start gap-5.5 max-sm:grid-cols-1 max-sm:justify-items-center',
  qr: 'm-0 flex flex-col items-center gap-2 rounded-2xl bg-white p-3.5 shadow-md ring-1 ring-border transition duration-200 ease-rebote animable:hover:-translate-y-0.5',
  qrImagen: 'block aspect-square w-42 [&_svg]:block [&_svg]:size-full',
  qrPie: 'max-w-42 text-center text-xs text-black/70',
  col: 'flex min-w-0 flex-col gap-3 max-sm:w-full',
  etiqueta: 'text-xs font-semibold text-muted-foreground',
  url: 'flex min-w-0 items-center gap-2 [&_input]:min-w-0 [&_input]:flex-1 [&_input]:font-mono [&_input]:text-xs',
  pasos:
    'mt-1 mb-0 flex list-none flex-col gap-2 p-0 text-sm text-muted-foreground [&_li]:flex [&_li]:items-start [&_li]:gap-2 [&_li]:leading-snug [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:flex-none',
  nota: 'm-0 flex items-center gap-2.5 rounded-lg bg-muted px-3.5 py-3 text-xs leading-snug text-muted-foreground max-sm:flex-wrap [&>svg]:size-4 [&>svg]:flex-none [&>span]:min-w-0 [&>span]:flex-1 [&_[data-slot=button]]:flex-none max-sm:[&_[data-slot=button]]:ml-auto',
};
