import { cn } from '@/lib/utils';

/**
 * Clases de Tareas (Parte B, M1 de Agenda y Tareas, 24-dic-2026): antes eran kit/estilos/ecovita/tareas*.css. El color de
 * cada categoría o cifra sale de `data-cat` con la utilidad `color-cat` (estilos/tokens-tareas.css): bg-cat, border-cat…
 */

/** Las cuatro cifras de arriba (Vencidas, Para hoy, Sin hora, Hechas hoy): cada una abre esa pestaña de la bandeja. */
export const CIFRAS = 'grid grid-cols-4 gap-3 max-md:grid-cols-2';
export const cifra = (activa: boolean) =>
  cn(
    'color-cat flex items-center gap-3 px-3.5 py-3 text-left text-foreground transition active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    activa ? 'border-cat/55 ring-3 ring-cat/15' : 'hover:border-cat/40',
  );
export const CIFRA_ICONO = 'grid size-9 flex-none place-items-center rounded-md bg-cat/14 text-cat';
export const CIFRA_NUM = 'block text-xl leading-tight font-bold tabular-nums';
export const CIFRA_TXT = 'text-xs text-muted-foreground';

/** Barra de quién (Mías, Delegadas, Equipo) y las categorías, que se pulsan para ocultar o mostrar. */
export const BARRA = 'flex flex-wrap items-center gap-3';
export const CATEGORIAS = 'flex flex-wrap gap-2';
export const categoria = (visible: boolean) =>
  cn(
    'color-cat inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-12',
    visible ? 'border-cat/40 bg-cat/9 text-foreground' : 'border-border bg-card text-muted-foreground line-through opacity-55',
  );
export const categoriaPunto = (visible: boolean) => cn('size-2 rounded-full bg-cat transition-transform', !visible && 'scale-50');
export const ACTUALIZANDO = 'ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground';

/** Calendario a la izquierda y la bandeja a la derecha; en pantallas medianas, una debajo de otra. */
export const CUERPO = 'cuerpo-tareas grid items-start gap-4';
export const AYUDA = 'mt-2 flex flex-col gap-1.5 text-xs text-muted-foreground [&_span]:inline-flex [&_span]:flex-wrap [&_span]:items-center [&_span]:gap-1';
export const TECLA = 'rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-2xs leading-none font-semibold text-foreground';

/** Círculo para marcar hecha una tarea (bandeja y aviso). */
export const CIRCULO_OK =
  'grid size-6 flex-none place-items-center rounded-full border-2 border-foreground/30 bg-transparent p-0 text-transparent transition active:not-disabled:scale-85 disabled:cursor-default disabled:opacity-45 aria-pressed:border-tarea-ok aria-pressed:bg-tarea-ok aria-pressed:text-white hover:not-disabled:border-tarea-ok hover:not-disabled:text-tarea-ok [&_svg]:size-3.5 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-2 pointer-coarse:size-8';
