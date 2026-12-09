import type { ReactNode } from 'react';
import { Icono } from './Icono';
import { cn } from '@/lib/utils';

/**
 * Pastilla de cifra: la pieza única de cifras de una página (plantilla de página, Carlos 9-dic-2026). Es la de la
 * Agenda: caja de ícono pequeña, valor en negrita y etiqueta corta, en una franja baja que no ocupa todo el ancho.
 * Las tarjetas grandes de cifras quedan solo en los paneles (Inicio, Reportes).
 */
export const PASTILLA =
  'inline-flex min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card/80 py-1.5 pr-3 pl-1.5 shadow-xs transition duration-200 ease-rebote hover:border-border animable:hover:-translate-y-px max-md:min-w-0 max-md:flex-1 max-md:basis-40 [&>i]:grid [&>i]:size-7.5 [&>i]:flex-none [&>i]:place-items-center [&>i]:rounded-lg [&>i]:bg-muted [&>i]:text-foreground [&>i]:not-italic [&>i_svg]:size-4 [&>span]:flex [&>span]:min-w-0 [&>span]:flex-col [&>span]:leading-tight [&_small]:text-2xs [&_small]:tracking-wide [&_small]:text-muted-foreground [&_small]:uppercase [&_small]:break-normal [&_b]:max-w-72 [&_b]:text-pretty [&_b]:text-sm [&_b]:text-foreground max-md:[&_b]:max-w-none';

/** Variante «cifra»: el número grande y la etiqueta al lado, en la misma línea («36 activos»). */
export const PASTILLA_CIFRA =
  '[&>span]:flex-row [&>span]:items-baseline [&>span]:gap-1.5 [&_b]:text-lg [&_b]:tabular-nums [&_small]:text-xs [&_small]:tracking-normal [&_small]:normal-case';

/** La franja: una fila de pastillas alineada a la izquierda, que pasa de línea si no cabe. */
export const FRANJA_CIFRAS = 'flex min-h-6 flex-wrap items-center gap-2 text-sm text-muted-foreground max-md:items-stretch print:hidden';

export type Cifra = {
  icono: string;
  etiqueta: ReactNode;
  valor: ReactNode;
  /** Dato con su rótulo arriba («Más pedido / Consulta general») en vez de cifra con etiqueta al lado. */
  dato?: boolean;
  titulo?: string;
};

export function Cifras({ cifras, etiqueta = 'De un vistazo', className }: { cifras: Cifra[]; etiqueta?: string; className?: string }) {
  return (
    <section className={cn(FRANJA_CIFRAS, className)} aria-label={etiqueta}>
      {cifras.map((c, i) => (
        <span key={i} className={cn(PASTILLA, !c.dato && PASTILLA_CIFRA)} title={c.titulo}>
          <i><Icono n={c.icono} /></i>
          {c.dato ? <span><small>{c.etiqueta}</small><b>{c.valor}</b></span> : <span><b>{c.valor}</b><small>{c.etiqueta}</small></span>}
        </span>
      ))}
    </section>
  );
}
