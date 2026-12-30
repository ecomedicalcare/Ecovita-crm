import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';
import { nf } from './formato';
import { Brillo } from './Brillo';

/**
 * Piezas pequeñas de texto y contenedor (Parte B, M1 de Nómina, 23-dic-2026): para que los módulos no escriban a mano
 * `ck-card`, `ck-code`, `ck-link`, `ck-bulk__count`, `ck-chartbox` ni `ck-pulse`. Por dentro siguen las clases del kit
 * (mismo aspecto); `tw-fin` las pasa a Tailwind en un solo lugar.
 */

type Contenedor = 'section' | 'article' | 'div' | 'aside' | 'main' | 'button' | 'form' | 'figure' | 'header';

/**
 * Tarjeta del kit. Por defecto es una sección con su relleno (24 px; 16 en el celular) y sus grupos separados; `apilada`
 * usa el aire del kit. Con `libre` solo pone la tarjeta (fondo, borde, radio y sombra) y el módulo arma su interior.
 */
export function Tarjeta({ clase, apilada, libre, como = 'section', children, ...resto }: {
  clase?: string; apilada?: boolean; libre?: boolean; como?: Contenedor; type?: 'button'; children: ReactNode;
  /** Para que el módulo ponga una variable de color en la tarjeta (borde de la categoría en PACS). */
  ref?: Ref<HTMLElement>;
} & Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'>) {
  const Etiqueta = como as 'section';
  const forma = libre ? '' : cn('p-6 max-sm:p-4', apilada ? 'ck-apilado' : 'flex min-w-0 flex-col gap-6');
  return <Etiqueta {...resto} className={cn('ck-card', forma, clase)}>{children}</Etiqueta>;
}

/** Código del registro (E003, ISR-01…), en letra de ancho fijo. */
export function Codigo({ children, clase }: { children: ReactNode; clase?: string }) {
  return <span className={cn('ck-code', clase)}>{children}</span>;
}

/** Nombre del registro que abre su detalle (dentro de la celda principal). */
export function BotonNombre({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="ck-link text-left font-semibold" onClick={onClick}>{children}</button>;
}

/** «N elegida(s)» de la barra de acciones en lote. */
export function ConteoElegidos({ n, texto = 'elegida(s)' }: { n: number; texto?: string }) {
  return <span className="ck-bulk__count"><b>{nf(n)}</b> {texto}</span>;
}

/** Caja de una gráfica; con `vacia` muestra el texto en su lugar sin cambiar el alto. */
export function CajaGrafica({ vacia, textoVacio, children }: { vacia?: boolean; textoVacio?: string; children: ReactNode }) {
  return (
    <div className={cn('ck-chartbox', vacia && 'is-empty')}>
      {/* Vacía no dibuja la gráfica: las barras SVG del kit quedarían debajo del aviso */}
      {vacia && textoVacio ? <div className="ck-chartbox__empty">{textoVacio}</div> : children}
    </div>
  );
}

/** Panel «Resumen» del módulo: celdas con su título pequeño. */
export function Resumen({ ocupado, children }: { ocupado?: boolean; children?: ReactNode }) {
  return <div className="ck-card ck-pulse" aria-busy={ocupado || undefined}>{children}</div>;
}

export function CeldaResumen({ titulo, ancha, children }: { titulo: ReactNode; ancha?: boolean; children: ReactNode }) {
  return (
    <div className={cn('ck-pulse__cell', ancha && 'ck-resumen__ancha')}>
      <span className="ck-lbl">{titulo}</span>
      {children}
    </div>
  );
}

/** Rótulo pequeño de un grupo o de un campo suelto (el mismo aspecto que la etiqueta de los campos). */
export function Rotulo({ children, clase }: { children: ReactNode; clase?: string }) {
  return <span className={cn('flex items-center gap-1.5 text-xs font-bold tracking-wide text-foreground', clase)}>{children}</span>;
}

/**
 * Esqueleto de carga de un bloque (Parte B, M1 de Agenda y Tareas, 24-dic-2026): un título corto y uno o dos bloques que
 * respiran. Es la única pieza de carga del CRM (auditoría HOM-001): ningún módulo dibuja la suya. `n` = cuántas piezas (2 o 3).
 */

export function Cargando({ n = 3, clase }: { n?: 2 | 3; clase?: string }) {
  // Piezas quietas y un solo brillo que las cruza (mov-8, T3), como EsqueletoModulo
  const pieza = 'block bg-foreground/7';
  return (
    <div className={cn('relative grid gap-3.5 overflow-hidden py-1 animable:animate-esqueleto-entra', clase)} aria-busy="true" role="status" aria-label="Cargando" data-esqueleto>
      <i className={cn(pieza, 'h-6.5 w-1/3 rounded-md')} />
      <i className={cn(pieza, 'h-30 w-full rounded-lg')} />
      {n === 3 && <i className={cn(pieza, 'h-55 w-full rounded-lg')} />}
      <Brillo />
    </div>
  );
}

/**
 * Anillo de tiempo restante (vigencia de una evaluación; Parte B, M1 de Evaluación médica, 25-dic-2026): cuánto queda
 * (`pct`), el número al centro, y al lado el texto con su fecha. El tono dice si está bien, por vencer, vencido o en pausa.
 */
const ANILLO = { ok: ['', 'text-ok-texto'], aviso: ['is-warn', 'text-aviso-texto'], peligro: ['is-danger', 'text-destructive-texto'], neutro: ['is-off', 'text-muted-foreground'] } as const;
export function Anillo({ pct, tono, centro, titulo, detalle, ayuda }: {
  pct: number; tono: keyof typeof ANILLO; centro: ReactNode; titulo: ReactNode; detalle?: ReactNode; ayuda?: string;
}) {
  const [clase, letra] = ANILLO[tono];
  return (
    <span className={cn('ck-ringwrap', clase)} title={ayuda}>
      <span className="ck-ring" style={{ '--ck-p': pct } as CSSProperties} aria-hidden="true"><b className={letra}>{centro}</b></span>
      <span className="ck-ringwrap__t"><b className={letra}>{titulo}</b>{detalle && <small>{detalle}</small>}</span>
    </span>
  );
}
