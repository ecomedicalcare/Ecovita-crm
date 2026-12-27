import type { FormEvent, ReactNode } from 'react';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Icono, Tarjeta } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Piezas de Mi perfil y del perfil de otra persona (Parte B · M1, 26-dic-2026): reemplazan perfil.css, perfil-2.css y
 * perfil-3.css (prefijo eco-pf-). Todas sobre la tarjeta del kit; el acento sigue a Personalizar, en claro y oscuro.
 */

/** Dos tarjetas lado a lado en escritorio y una sobre otra desde tablet hacia abajo (era .eco-pf-dos). */
export const DOS = 'grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2 *:min-w-0';
/** Texto de ayuda pequeño (era .ck-hint dentro del perfil). */
export const AYUDA = 'm-0 text-xs leading-relaxed text-muted-foreground';
/** Fila de botones al pie de una tarjeta, a la derecha (era .eco-pf-pie). */
export const PIE = 'flex flex-wrap justify-end gap-2';
/** Lista con una línea punteada entre filas (sesiones, dispositivos, intentos, historial; era .eco-pf-lista). */
export const LISTA = 'm-0 grid list-none gap-0 p-0 *:flex *:min-w-0 *:items-center *:gap-2 *:border-b *:border-dashed *:border-border *:py-2 *:last:border-b-0';
/** Texto de una fila de lista: nombre arriba y detalle abajo, sin salirse (era .eco-pf-lista__txt). */
export const FILA_TXT = 'grid min-w-0 flex-1 gap-0.5 [&>b]:text-sm [&>b]:text-foreground [&>b]:wrap-anywhere [&>small]:text-xs [&>small]:text-muted-foreground [&>small]:wrap-anywhere';

/**
 * Tarjeta con su cabecera: ícono opcional, título, una línea de ayuda debajo y, a la derecha, un estado o una acción
 * (era .ck-card.eco-pf-caja + .eco-pf-caja__head). Con `onSubmit` la tarjeta es el formulario.
 */
export function Caja({ titulo, icono, color, ayuda, extra, onSubmit, clase, datos, children }: {
  titulo: ReactNode; icono?: string;
  /** Color propio del ícono (contraseña, verificación…); sin él, el ícono va en gris neutro. */
  color?: string;
  ayuda?: ReactNode; extra?: ReactNode; onSubmit?: (e: FormEvent) => void; clase?: string;
  datos?: Record<`data-${string}`, string>;
  children?: ReactNode;
}) {
  return (
    <Tarjeta como={onSubmit ? 'form' : 'section'} clase={cn('gap-4', clase)} {...datos}
      {...((onSubmit ? { onSubmit, noValidate: true } : {}) as object)}>
      <header className="flex min-w-0 flex-wrap items-center gap-3">
        {icono && color && <CajaIcono icono={icono} color={color} tamano="lg" />}
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="m-0 flex items-center gap-2 text-base font-extrabold text-foreground [&_svg]:size-4 [&_svg]:flex-none">{icono && !color && <Icono n={icono} className="text-muted-foreground" />}{titulo}</h3>
          {ayuda && <p className={cn(AYUDA, 'mt-0.5')}>{ayuda}</p>}
        </div>
        {extra && <div className="ml-auto flex flex-none flex-wrap items-center gap-2">{extra}</div>}
      </header>
      {children}
    </Tarjeta>
  );
}

/** Caja del ícono de una fila de lista, con el tinte del acento (era .eco-pf-lista__ico). */
export const ICONO_FILA = 'grid size-9 flex-none place-items-center rounded-md bg-primary/11 text-primary dark:text-primary-claro [&_svg]:size-4';
/** Botones de una fila de lista, a la derecha (era .eco-pf-lista__acc). */
export const ACCIONES_FILA = 'flex flex-none gap-1';
/** Detalle apagado junto al nombre (era .eco-pf-tenue). */
export const TENUE = 'font-normal text-muted-foreground';
