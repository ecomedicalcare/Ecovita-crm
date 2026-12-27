import type { CSSProperties } from 'react';
import type { Tono } from '@/components/ecognia/tonos';

/**
 * Clases de Médico-legales (Parte B, 26-dic-2026). Antes eran `.dlg-*` en medicolegal.css y medicolegal-2.css.
 * El color de cada estado: ok, aviso y peligro son tonos del kit; «revocado» es su violeta (`text-revocado`).
 */
export const conK = (k: string) => ({ ['--k' as string]: k }) as CSSProperties;

/** Estado del documento → tono de la Insignia (revocado lleva su color propio). */
export const TONO: Record<'ok' | 'pend' | 'rev' | 'anu' | 'neu', Tono> = { ok: 'ok', pend: 'aviso', rev: 'neutro', anu: 'peligro', neu: 'neutro' };
export const REVOCADO = '#7c3aed';

/** Código del documento (DL-2026-…), en mono y con el acento. */
export const CODIGO = 'font-mono text-xs font-semibold tracking-wide text-primary dark:text-primary-claro';
/** Celda de dos líneas de la tabla: dato y detalle. */
export const CELDA = 'flex min-w-0 flex-col gap-0.5 [&>b]:truncate [&>b]:text-sm [&>b]:font-semibold [&>small]:flex [&>small]:flex-wrap [&>small]:items-center [&>small]:gap-1 [&>small]:text-xs [&>small]:text-muted-foreground';
/** Etiqueta pequeña (representante, lectura, días esperando). */
export const ETIQUETA = 'inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground [&>svg]:size-3';
/** Rótulo en versalitas de una sección del panel. */
export const ROTULO = 'text-xs font-bold tracking-wider text-muted-foreground uppercase';
/** Ficha de datos del panel: rótulo arriba y valor. */
export const KV = 'grid gap-4 sm:grid-cols-2';
/** Aviso de color (revocado o anulado). */
export const AVISO = 'flex gap-2 rounded-lg p-4 text-sm [&>div]:flex [&>div]:flex-col [&>div]:gap-0.5 [&_span]:text-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
/** Botón cuadrado con ícono y texto de la barra de acciones del panel (PDF, Correo, Verificar…). */
export const ACCION = 'flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card px-1 py-2 text-xs font-bold leading-tight text-foreground no-underline transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 [&>svg]:size-4';
/** Tarjeta elegible del asistente (plantilla o modo de firma); marcada con el anillo del acento. */
export const ELEGIBLE = 'relative flex cursor-pointer flex-col gap-1 rounded-lg border-2 border-border bg-card p-4 text-left text-foreground transition-colors hover:border-primary/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
export const ELEGIDA = 'border-primary ring-4 ring-primary/14';
/** Ícono en su cuadrito con el acento. */
export const ICONO_ACC = 'grid size-8 flex-none place-items-center rounded-md bg-primary/10 text-primary dark:text-primary-claro [&>svg]:size-4';
/** Iniciales en círculo con el acento. */
export const AVATAR = 'grid size-10 flex-none place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground';
/** Caja suave (paciente elegido, resumen). */
export const SUAVE = 'rounded-lg border border-border bg-muted p-4';
/** Color de la franja y de las barras por estado (semánticos: iguales en todas las paletas). */
export const COLOR_ESTADO: Record<'ok' | 'pend' | 'rev' | 'anu', string> = { ok: '#059669', pend: '#d97706', rev: REVOCADO, anu: '#dc2626' };
