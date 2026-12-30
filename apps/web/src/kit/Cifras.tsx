import type { ReactNode } from 'react';
import { Icono } from './Icono';
import { MiniSerie } from './MiniSerie';
import { cn } from '@/lib/utils';

/**
 * Pastilla de cifra: la pieza única de cifras de una página (plantilla de página, Carlos 9-dic-2026). Es la de la
 * Agenda: caja de ícono pequeña, valor en negrita y etiqueta corta, en una franja baja que no ocupa todo el ancho.
 * Las tarjetas grandes de cifras quedan solo en los paneles (Inicio, Reportes).
 */
export const PASTILLA =
  'inline-flex min-w-0 items-center gap-2 rounded-lg border border-border/70 bg-card/80 py-1.5 pr-3 pl-1.5 shadow-suave transition dur-panel ease-rebote hover:border-border animable:hover:-translate-y-px [&>i]:grid [&>i]:size-7.5 [&>i]:flex-none [&>i]:place-items-center [&>i]:rounded-md [&>i]:bg-muted [&>i]:text-foreground [&>i]:not-italic [&>i_svg]:size-4 [&>span]:flex [&>span]:min-w-0 [&>span]:flex-col [&>span]:leading-tight [&_small]:text-2xs [&_small]:tracking-wide [&_small]:text-muted-foreground [&_small]:uppercase [&_small]:wrap-break-word [&_b]:max-w-72 [&_b]:text-pretty [&_b]:text-sm [&_b]:text-foreground max-md:[&_b]:max-w-none';

/** Variante «cifra»: el número grande y la etiqueta al lado, en la misma línea («36 activos»). */
export const PASTILLA_CIFRA =
  '[&_b]:whitespace-nowrap [&>span]:flex-row [&>span]:flex-wrap [&>span]:items-baseline [&>span]:gap-x-1.5 [&_b]:text-lg [&_b]:tabular-nums [&_small]:text-xs [&_small]:tracking-normal [&_small]:normal-case';

/** La franja: una fila de pastillas alineada a la izquierda, que pasa de línea si no cabe. */
export const FRANJA_CIFRAS = 'flex min-h-6 flex-wrap items-center gap-2 text-sm text-muted-foreground max-md:grid max-md:grid-cols-2 max-md:items-stretch xxs:grid-cols-1 print:hidden';
// RES-006 (30-dic-2026): a menos de 300 px una pastilla por fila, la cifra nunca se parte («+2 / 5») y la etiqueta
// larga baja de línea dentro de su pastilla en vez de salirse

export type Cifra = {
  icono: string;
  etiqueta: ReactNode;
  valor: ReactNode;
  /** Dato con su rótulo arriba («Más pedido / Consulta general») en vez de cifra con etiqueta al lado. */
  dato?: boolean;
  titulo?: string;
  /** Tendencia de la cifra (mini gráfica a la derecha de la pastilla). */
  serie?: number[];
  /** Si la cifra filtra la lista o abre algo, se vuelve botón. */
  onClick?: () => void;
  /** Tarjetas de cifra: cambio frente al periodo anterior («+3 vs ayer»), con su tono. */
  cambio?: { texto: string; tono?: 'sube' | 'baja' | 'aviso' | 'neutro' };
  /** Tarjetas de cifra: la cifra en rojo cuando es mala (pérdida, atraso). */
  alerta?: boolean;
  /** Tarjetas de cifra: línea fina bajo la cifra («de 20 en total»). */
  nota?: ReactNode;
  /** Tarjetas de cifra: la mini gráfica que va con el dato. */
  grafico?: { tipo: 'barras' | 'linea'; v: number[] } | { tipo: 'medidor'; valor: number; total: number };
};

const BOTON = 'cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

export function Cifras({ cifras, etiqueta = 'De un vistazo', extra, className }: { cifras: Cifra[]; etiqueta?: string; extra?: ReactNode; className?: string }) {
  return (
    <section className={cn(FRANJA_CIFRAS, className)} aria-label={etiqueta}>
      {cifras.map((c, i) => {
        const dentro = <><i><Icono n={c.icono} /></i>
          {c.dato ? <span><small>{c.etiqueta}</small><b>{c.valor}</b></span> : <span><b>{c.valor}</b><small>{c.etiqueta}</small></span>}
          {c.serie && <MiniSerie v={c.serie} className="h-5.5 w-14 flex-none overflow-visible text-marca max-md:hidden" />}</>;
        const clases = cn(PASTILLA, !c.dato && PASTILLA_CIFRA);
        return c.onClick
          ? <button key={i} type="button" className={cn(clases, BOTON)} title={c.titulo} onClick={c.onClick}>{dentro}</button>
          : <span key={i} className={clases} title={c.titulo}>{dentro}</span>;
      })}
      {extra}
    </section>
  );
}

/**
 * Cifras grandes del panel «Resumen» (como los tableros de hoy): una fila fina con la etiqueta arriba, la cifra grande
 * y su mini gráfica, separadas por líneas finas. La primera va en el color de acento.
 */
export function CifrasGrandes({ cifras }: { cifras: Cifra[] }) {
  return (
    <dl className="ck-resumen__cifras">
      {cifras.map((c, i) => (
        <div key={i} title={c.titulo}>
          <dt>{c.etiqueta}</dt>
          <dd><b className={i === 0 ? 'text-marca' : undefined}>{c.valor}</b>{c.serie && <MiniSerie v={c.serie} />}</dd>
        </div>
      ))}
    </dl>
  );
}
