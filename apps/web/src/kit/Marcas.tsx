import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { nf } from './formato';

/**
 * Piezas pequeñas de texto y contenedor (Parte B, M1 de Nómina, 23-dic-2026): para que los módulos no escriban a mano
 * `ck-card`, `ck-code`, `ck-link`, `ck-bulk__count`, `ck-chartbox` ni `ck-pulse`. Por dentro siguen las clases del kit
 * (mismo aspecto); `tw-fin` las pasa a Tailwind en un solo lugar.
 */

/** Tarjeta de una sección con su relleno (24 px; 16 en el celular). `apilada` separa sus grupos con el aire del kit. */
export function Tarjeta({ clase, apilada, children, ...resto }: { clase?: string; apilada?: boolean; children: ReactNode }
  & Omit<ComponentProps<'section'>, 'className' | 'children'>) {
  return <section {...resto} className={cn('ck-card p-6 max-sm:p-4', apilada ? 'ck-apilado' : 'flex min-w-0 flex-col gap-6', clase)}>{children}</section>;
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
