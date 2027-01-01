/**
 * Clases de Tailwind de Configuraciones (Parte B · M1, 26-dic-2026): reemplazan las 17 hojas viejas del módulo
 * (configuracion.css, empresa.css, hub*.css, finanzas.css…). Un solo lugar para que el centro, las áreas y cada sección
 * se vean igual. El color propio de un área o sección viaja en --k (text-k, bg-k/…), como el de las citas de la Agenda;
 * las acciones usan el acento de Personalizar.
 */

/** Texto de ayuda o nota pequeña debajo de un bloque (era .cfg-hint). */
export const AYUDA = 'text-xs leading-relaxed text-muted-foreground';
/** Rejilla de campos: dos columnas desde tablet y una en el celular (era .cfg-hub-grid / .ck-grid). */
export const CAMPOS = 'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2';
/** Rejilla de tres columnas (era .ck-grid--3). */
export const CAMPOS_3 = 'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';
/** Ocupa todo el ancho de la rejilla (era .cfg-full). */
export const ANCHO = 'sm:col-span-full';
/** Título pequeño de un bloque dentro de una tarjeta (versalitas apagadas). */
export const SUBTITULO = 'm-0 text-xs font-extrabold tracking-wider text-muted-foreground uppercase';
/** Nota con fondo suave (era .cfg-nota / .ck-soft con borde). */
export const NOTA = 'm-0 rounded-md border border-border bg-muted/60 p-4 text-sm leading-relaxed';
/** Separador fino entre bloques de una tarjeta (era .cfg-sep). */
export const SEP = 'h-px w-full bg-border';
/** Caja de un ícono teñido con el color de la sección (--k). */
export const ICONO_TONO = 'grid size-10 flex-none place-items-center rounded-lg bg-k/14 text-k [&_svg]:size-5';
/** El mismo ícono con el acento de la paleta (tarjetas de área del centro). */
export const ICONO_ACENTO = 'grid size-10 flex-none place-items-center rounded-lg bg-primary/14 text-primary dark:text-primary-claro [&_svg]:size-5';
/** Campo con un cambio sin guardar (era .cfg-cambio): un anillo ámbar suave alrededor. */
export const CAMBIO = 'ring-3 ring-aviso/30';
/** Campo que pasa su revisión (era .cfg-bien) o que no (era .cfg-mal). */
export const BIEN = 'border-ok/60';
export const MAL = 'border-destructive';
/** Lista de fichas o chips que pasa a varias líneas. */
export const CHIPS = 'flex min-w-0 flex-wrap gap-2';
/** Ficha pequeña de un dato (era .cfg-chips span). */
export const FICHA = 'inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-foreground [&_svg]:size-3.5';
/** Fila de botones que pasa a varias líneas. */
export const BOTONES = 'flex min-w-0 flex-wrap items-center gap-2';
/** Código o valor técnico en letra de ancho fijo (era .ck-code dentro de un texto). */
export const MONO = 'rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all';

/** «De un vistazo» arriba de una sección: tres celdas (cuatro con VISTAZO_4); una columna en el celular. */
export const VISTAZO = 'grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-cfg-vistazo';
export const VISTAZO_4 = 'grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-cfg-vistazo-4';
/** Celda del vistazo: rótulo pequeño (small), dato (b) y detalle (span), apilados. */
export const CELDA =
  'flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card p-4 [&_small]:text-2xs [&_small]:font-extrabold [&_small]:tracking-wider [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-base [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-1 [&_span]:text-sm [&_span]:text-muted-foreground';
/** Celda principal: ícono o logo a la izquierda y el texto al lado, con un tinte suave del acento. */
export const CELDA_PRINCIPAL =
  'flex min-w-0 flex-row items-center gap-4 rounded-lg border border-border bg-linear-135 from-primary/12 to-card to-70% p-4 [&_small]:text-2xs [&_small]:font-extrabold [&_small]:tracking-wider [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-base [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-1 [&_span]:text-sm [&_span]:text-muted-foreground';
/** Logo o ícono de la celda principal. */
export const LOGO_CELDA = 'grid size-13 flex-none place-items-center overflow-hidden rounded-md bg-primary/14 font-extrabold text-primary dark:text-primary-claro [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain [&_svg]:size-6';
/** Anillo de avance pequeño (perfil completo, escudo): --p = porcentaje. */
export const ANILLO = 'grid size-14 flex-none place-items-center rounded-full anillo-cfg';
export const ANILLO_CENTRO = 'grid size-11 place-items-center rounded-full bg-card text-sm font-extrabold not-italic';

/** Formulario con su vista previa en vivo al lado (debajo en tablet y celular). */
export const CON_PREVIA = 'grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-cfg-previa';
/** La vista previa: pegada al hacer scroll en escritorio. */
export const PREVIA = 'flex min-w-0 flex-col gap-2 xl:sticky xl:top-20';
/** Caja de una muestra en vivo (tarjeta, pie de correo, mensaje). */
export const MUESTRA = 'flex min-w-0 flex-col gap-2 rounded-md border border-border bg-muted/60 p-4 text-sm';
/** Medidas en fila (ancho, alto…) con su nota al lado (era .cfg-dims). */
export const MEDIDAS = 'flex min-w-0 flex-wrap items-end gap-4 [&>small]:flex-1 [&>small]:basis-56';
/** Nota de una línea con su ícono y fondo suave (era .cfg-hp-nota). */
export const NOTA_ICONO = 'm-0 flex min-w-0 items-center gap-2 rounded-md bg-muted/60 p-2 text-sm [&>svg]:flex-none';
/** Ícono al inicio de una fila de lista (sucursal, secuencia, impuesto…). */
export const ICONO_FILA = 'grid size-8 flex-none place-items-center rounded-md bg-primary/12 text-primary dark:text-primary-claro [&_svg]:size-4';
/** Fila de una lista corta (tipos, avisos): fondo suave, el texto crece y las acciones al final. */
export const ITEM = 'flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-muted/60 p-2';
/** Texto de un ITEM: título y detalle apilados. */
export const ITEM_TEXTO = 'flex min-w-0 flex-1 basis-32 flex-col text-sm [&_b]:wrap-anywhere [&_small]:text-xs [&_small]:text-muted-foreground';
/** Tono de la insignia del kit para los tonos de siempre de shared (`ok`, `warn`, `danger`, `info`). */
export const TONO: Record<string, 'neutro' | 'ok' | 'aviso' | 'peligro' | 'info'> = { '': 'neutro', ok: 'ok', warn: 'aviso', danger: 'peligro', info: 'info', viol: 'info' };
/** Resultado de una prueba o aviso corto con su ícono (era .cfg-hub-res): bien, mal o dato. */
const RES = 'm-0 flex min-w-0 items-start gap-2 rounded-md p-2 text-xs [&>svg]:mt-px [&>svg]:flex-none';
export const RES_OK = `${RES} bg-ok/12 [&>svg]:text-ok-texto`;
export const RES_MAL = `${RES} bg-aviso/12 [&>svg]:text-aviso-texto`;
export const RES_INFO = `${RES} bg-info/12 [&>svg]:text-info-texto`;
/** Barra de uso (comprobantes): verde, ámbar desde 75 % y roja desde 90 %. */
export const BARRA_USO = 'my-1 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-muted';
export const tonoUso = (pct: number) => (pct >= 90 ? 'bg-destructive' : pct >= 75 ? 'bg-aviso' : 'bg-ok');
/** Serie de un comprobante (B01, E31…) en su pastilla del acento. */
export const SERIE = 'inline-grid h-9 min-w-11 flex-none place-items-center rounded-md bg-primary px-1.5 text-xs font-extrabold text-primary-foreground';
/** Tarjeta a la que salta el índice: el título queda debajo de la barra superior y del índice pegado (31-dic-2026). */
export const DESTINO = 'scroll-mt-34';
/** Índice de una sección larga (Horarios, Notificaciones, PACS…): fila pegada arriba con un enlace por tarjeta. */
export const NAV_SECCIONES =
  'sticky top-18 z-20 flex gap-2 overflow-x-auto rounded-lg border border-border bg-card/88 p-2 backdrop-blur-md [&>a]:pointer-coarse:min-h-12 [&>a]:inline-flex [&>a]:flex-none [&>a]:items-center [&>a]:gap-2 [&>a]:rounded-md [&>a]:p-2 [&>a]:text-sm [&>a]:font-bold [&>a]:text-muted-foreground [&>a]:no-underline [&>a:hover]:bg-primary/10 [&>a:hover]:text-foreground [&>a:focus-visible]:bg-primary/10';
