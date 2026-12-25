import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ELEGIDO } from '@/components/ecognia/Chips';
import { FOCO } from '@/components/ecognia/tonos';
import { Cifras } from './Cifras';

/**
 * Piezas chicas del POS (Parte B · M1, 25-dic-2026), hechas con Tailwind y la receta «elegido» del kit. Reemplazan las
 * clases pos-paso, pos-pasos, pos-cambio y pos-quitar de la hoja vieja pos.css. Todo para el dedo: 48 px de alto.
 */

/** Fila de botones rápidos (cantidades, descuentos, billetes sugeridos, cajeros) que pasa a otra línea si no cabe. */
export const PASOS = 'flex flex-wrap items-center gap-2';

/** Botón del pie de un modal que borra o quita (va a la izquierda, en rojo). */
export const QUITAR = 'mr-auto text-destructive-texto';

/** Campo de número del POS: cifras tabulares. */
export const NUM = 'min-w-0 tabular-nums';

/** Texto de aviso (caja cerrada, PIN equivocado). */
export const AVISO = 'm-0 text-sm text-aviso-texto';

/** Botón rápido que se enciende (aria-pressed): una cantidad, un porcentaje, un método de pago, un cajero. */
export function Paso({ on, className, children, ...resto }: { on: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={resto.role ? undefined : on}
      className={cn('inline-flex min-h-12 min-w-14 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg border px-4 font-bold tabular-nums transition-colors [&>svg]:size-4',
        on ? cn(ELEGIDO, 'inset-ring-1 inset-ring-primary') : 'border-border bg-card text-foreground hover:bg-muted', FOCO, className)}
      {...resto}>
      {children}
    </button>
  );
}

/** Cambio, falta o sobra en grande: verde si cuadra o sobra para devolver, rojo si falta. */
export function Saldo({ texto, valor, falta, className }: { texto: string; valor: number; falta?: boolean; className?: string }) {
  return (
    <p aria-live="polite" className={cn('m-0 flex items-baseline justify-between gap-4 rounded-lg px-4 py-3 text-2xl font-extrabold',
      falta ? 'bg-destructive/10 text-destructive-texto' : 'bg-ok/10 text-ok-texto', className)}>
      <span className="text-base font-semibold">{texto}</span><Cifras valor={valor} />
    </p>
  );
}
