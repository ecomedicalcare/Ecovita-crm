/**
 * Clases de Tailwind del asistente de Facturación electrónica (Parte B · M1, 26-dic-2026): reemplazan ecf.css. Los tonos
 * son los semánticos del kit (ok, aviso, peligro), los mismos en claro y oscuro.
 */
import { cn } from '@/lib/utils';

/** Fila de «Activar»: el texto crece y el botón pasa abajo si no cabe. */
export const FILA_ACTIVAR = 'flex w-full min-w-0 flex-wrap items-center gap-x-6 gap-y-3 [&>p]:m-0 [&>p]:flex [&>p]:flex-1 [&>p]:basis-64 [&>p]:items-center [&>p]:gap-2 [&>p]:text-sm';
/** Línea de estado con su ícono (aviso o error corto). */
export const AVISO = 'm-0 flex items-center gap-2 text-sm';
/** Resultado de la verificación en una línea (verde o rojo). */
export const RESULTADO = 'm-0 flex items-center gap-2 text-sm font-bold';

export type Tono = 'ok' | 'ojo' | 'mal';
/** Caja del certificado cargado: verde si está vigente, ámbar si vence pronto. */
export const caja = (t: Tono) => cn('flex w-full min-w-0 flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 [&>svg]:flex-none [&>span]:grid [&>span]:min-w-0 [&>span]:flex-1 [&>span]:basis-56 [&_small]:text-xs [&_small]:text-muted-foreground',
  t === 'ok' ? 'border-ok/25 bg-ok/8 [&>svg]:text-ok-texto' : 'border-aviso/30 bg-aviso/9 [&>svg]:text-aviso-texto');
/** Color del texto de un tono. */
export const textoTono = (t: Tono) => (t === 'ok' ? 'text-ok-texto' : t === 'ojo' ? 'text-aviso-texto' : 'text-destructive-texto');
/** Fondo sólido de un tono (ícono redondo de cada paso de la verificación). */
export const fondoTono = (t: Tono) => (t === 'ok' ? 'bg-ok' : t === 'ojo' ? 'bg-aviso' : 'bg-destructive');
