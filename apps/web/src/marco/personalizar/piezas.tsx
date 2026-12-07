import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Piezas que comparten las pestañas de Personalizar (Tailwind + tokens, sin hoja propia). */

/** Título de un grupo de opciones («Modo», «Paleta base»…). */
export function Titulo({ children }: { children: ReactNode }) {
  return <h6 className="m-0 mt-2.5 text-2xs font-extrabold tracking-widest text-muted-foreground uppercase first:mt-0">{children}</h6>;
}

/** Texto de ayuda debajo o encima de un bloque. */
export function Nota({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('m-0 text-xs text-muted-foreground', className)}>{children}</p>;
}

/** Campos en 3 columnas en escritorio, 2 en tablet y 1 en el celular. */
export function Grilla({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

/** Tantas tarjetas de opción como quepan. */
export function Opciones({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-opciones gap-2">{children}</div>;
}

/** Borde y anillo de la paleta cuando la opción está elegida (aria-pressed). */
export const ELEGIDA = 'aria-pressed:border-primary aria-pressed:ring-3 aria-pressed:ring-primary/15';

/** Tarjeta de opción: ícono o muestras, nombre y, si va, una insignia arriba. */
export function Opcion({ on, insignia, className, children, ...resto }: ComponentProps<'button'> & { on: boolean; insignia?: string }) {
  return (
    <button type="button" aria-pressed={on} {...resto}
      className={cn('relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3 text-xs font-semibold text-foreground transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50', ELEGIDA, className)}>
      {insignia && <em className="absolute -top-2 right-1.5 rounded-full bg-primary px-1.5 py-0.5 text-2xs font-extrabold text-primary-foreground not-italic">{insignia}</em>}
      {children}
    </button>
  );
}

/** Puntos de color de una paleta o de un tema. */
export function Muestras({ colores }: { colores: string[] }) {
  return <span className="flex gap-0.5">{colores.map((c, i) => <i key={i} className="size-4.5 rounded-full ring-1 ring-foreground/10" style={{ background: c }} />)}</span>;
}

/** Cuadro de color que abre el selector del sistema. */
export function MuestraColor({ color, etiqueta, valor, onCambiar, title }: { color: string; etiqueta: string; valor: string; onCambiar: (v: string) => void; title?: string }) {
  return (
    <label title={title ?? 'Elegir color'} style={color === 'transparent' ? undefined : { background: color }}
      className={cn('relative size-10 flex-none cursor-pointer overflow-hidden rounded-lg border border-border ring-3 ring-card ring-inset focus-within:ring-ring/50', color === 'transparent' && 'bg-cuadros')}>
      <input type="color" value={valor} aria-label={etiqueta} onChange={(e) => onCambiar(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </label>
  );
}
