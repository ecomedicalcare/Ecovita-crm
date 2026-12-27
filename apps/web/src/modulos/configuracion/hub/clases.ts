/**
 * Clases de Tailwind de IA y APIs › Comunicación (Parte B · M1, 26-dic-2026): reemplazan hub.css, hub2.css y hub3.css.
 * El color propio de la sección viaja en --k (text-k, bg-k), como en el resto de Configuraciones.
 */
import { cn } from '@/lib/utils';

/** Caja «Probar» (correo, WhatsApp, SMS o un proveedor): título, campo + botón y el resultado. */
export const PROBAR = 'flex min-w-0 flex-col gap-2 rounded-2xl bg-muted/60 p-4';
export const PROBAR_TITULO = 'inline-flex items-center gap-1.5 text-xs font-extrabold [&_svg]:size-4 [&_em]:font-semibold [&_em]:text-muted-foreground [&_em]:not-italic';
export const PROBAR_FILA = 'flex min-w-0 flex-wrap items-end gap-2 [&>*:first-child]:min-w-0 [&>*:first-child]:flex-1 [&>*:first-child]:basis-48';
/** Enlace en forma de botón dentro de un texto («Reactivar ya», «Usar la plantilla»…). */
export const ENLACE = 'inline-flex items-center gap-1 border-0 bg-transparent p-0 font-bold text-primary dark:text-primary-claro pointer-coarse:min-h-12 pointer-coarse:px-2 [&_svg]:size-3.5 disabled:opacity-50';
/** Plantilla de un mensaje con sus variables y el contador de letras al pie. */
export const PLANTILLA = 'flex min-w-0 flex-col gap-2';
export const PLANTILLA_PIE = 'flex min-w-0 flex-wrap items-start justify-between gap-2';
/** Contador de letras de una plantilla (ámbar cuando pasa del largo de un SMS). */
export const contador = (aviso: boolean) => cn('text-2xs whitespace-nowrap', aviso ? 'font-bold text-aviso-texto' : 'text-muted-foreground');
/** Burbuja de la vista previa, como llega al teléfono. */
export const BURBUJA =
  'max-w-112 self-start rounded-2xl rounded-bl-sm border border-whatsapp/22 bg-whatsapp/14 px-3 py-2 [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1 [&>span]:text-2xs [&>span]:font-extrabold [&>span]:tracking-wider [&>span]:text-muted-foreground [&>span]:uppercase [&>p]:m-0 [&>p]:mt-1 [&>p]:text-sm [&>p]:wrap-anywhere [&>p]:whitespace-pre-wrap';
/** Bloque de un tema dentro de una tarjeta (plantillas, avisos), con aire arriba. */
export const SUBBLOQUE = 'mt-4 flex min-w-0 flex-col gap-2';
/** Parte que depende de un interruptor: apagada se ve tenue. */
export const depende = (on: boolean) => cn('transition-opacity', !on && 'opacity-55');
/** Barra de uso (cuota de un proveedor o de Brevo): --p = porcentaje; verde, ámbar desde 70 % y roja desde 90 %. */
export const BARRA = 'block h-1.5 w-full overflow-hidden rounded-full bg-muted';
export const tonoBarra = (pct: number) => (pct >= 90 ? 'bg-destructive' : pct >= 70 ? 'bg-aviso' : 'bg-ok');
