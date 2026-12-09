import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Casilla de «elegir toda la página» en la cabecera (empresas-4): marcada, a medias o vacía. */
export interface SeleccionFilas { todos: boolean; parcial: boolean; alternar: () => void }

/**
 * Tabla del kit (la de Órdenes: .ck-filas, título «Acciones») con sus columnas en una sola prop (9-dic-2026).
 * `cols` es el grid-template-columns de las filas en escritorio; en el celular cada fila pasa a tarjeta.
 * Las filas van como hijos: `<div role="row" className="ck-fila">` con celdas `.ck-fila__t` y `.ck-fila__acts`.
 * Con `seleccion`, la tabla lleva la columna de casillas (como Evaluaciones): cada fila pone su `<Marca />` primero.
 */
export function Filas({ etiqueta, cols, cabeceras, acciones = true, clase, seleccion, children }: {
  etiqueta: string; cols: string; cabeceras: string[]; acciones?: boolean; clase?: string; seleccion?: SeleccionFilas; children: ReactNode;
}) {
  const s = seleccion;
  return (
    <div className="ck-filas-cont">
      <div className={cn('ck-filas is-cols', !s && 'is-sinchk', clase)} role="table" aria-label={etiqueta}
        style={{ '--filas-cols': s ? `2rem ${cols}` : cols } as CSSProperties}>
        <div className="ck-fila is-cab" role="row">
          {s && <><label className="ck-fila__chk"><input type="checkbox" aria-label="Elegir toda la página" checked={s.todos}
            ref={(el) => { if (el) el.indeterminate = s.parcial; }} onChange={s.alternar} /></label>
            <span className="ck-fila__cab-tarj">Elegir toda la página</span></>}
          {cabeceras.map((c) => <span key={c} role="columnheader">{c}</span>)}
          {acciones && <span role="columnheader" className="ck-fila__acts">Acciones</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Casilla de una fila (primera celda cuando la tabla lleva `seleccion`). */
export function Marca({ marcada, alternar, etiqueta }: { marcada: boolean; alternar: () => void; etiqueta: string }) {
  return <label className="ck-fila__chk" role="cell"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={etiqueta} /></label>;
}

/** Celda con su etiqueta (visible solo cuando la fila es tarjeta, en el celular). */
export function Celda({ etiqueta, clase, children }: { etiqueta: string; clase?: string; children: ReactNode }) {
  return <div className={cn('ck-fila__t items-start', clase)} role="cell"><span className="ck-fila__lbl">{etiqueta}</span>{children}</div>;
}
