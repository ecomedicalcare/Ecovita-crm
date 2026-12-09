import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Tabla del kit (la de Órdenes: .ck-filas, título «Acciones») con sus columnas en una sola prop (9-dic-2026).
 * `cols` es el grid-template-columns de las filas en escritorio; en el celular cada fila pasa a tarjeta.
 * Las filas van como hijos: `<div role="row" className="ck-fila">` con celdas `.ck-fila__t` y `.ck-fila__acts`.
 */
export function Filas({ etiqueta, cols, cabeceras, acciones = true, clase, children }: {
  etiqueta: string; cols: string; cabeceras: string[]; acciones?: boolean; clase?: string; children: ReactNode;
}) {
  return (
    <div className="ck-filas-cont">
      <div className={cn('ck-filas is-sinchk is-cols', clase)} role="table" aria-label={etiqueta} style={{ '--filas-cols': cols } as CSSProperties}>
        <div className="ck-fila is-cab" role="row">
          {cabeceras.map((c) => <span key={c} role="columnheader">{c}</span>)}
          {acciones && <span role="columnheader" className="ck-fila__acts">Acciones</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Celda con su etiqueta (visible solo cuando la fila es tarjeta, en el celular). */
export function Celda({ etiqueta, clase, children }: { etiqueta: string; clase?: string; children: ReactNode }) {
  return <div className={cn('ck-fila__t items-start', clase)} role="cell"><span className="ck-fila__lbl">{etiqueta}</span>{children}</div>;
}
