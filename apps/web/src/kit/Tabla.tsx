import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Casilla de «elegir toda la página» en la cabecera (empresas-4): marcada, a medias o vacía. */
export interface SeleccionFilas { todos: boolean; parcial: boolean; alternar: () => void }

/** Cabecera de columna: el texto, o el texto con `num` si la columna lleva cifras (a la derecha, como sus celdas). */
export type Cabecera = string | { texto: string; num?: boolean };

/** Cifras de ancho fijo (las columnas no «bailan») y, en la tabla de escritorio, a la derecha (D1 de ui-3). */
const NUM = 'tabular-nums @4xl/ckfilas:items-end @4xl/ckfilas:text-right';

/**
 * Tabla única de Ecognia (ui-3 D1, Carlos 11-dic-2026; antes `Filas`, misma forma de uso). Filas separadas por una
 * línea fina, sin cebra; la cabecera queda fija al bajar (Personalizar › encabezado fijo); fila de 40 px y 48 en
 * táctil; cifras a la derecha (`num` en la cabecera y en la `Celda`); «Acciones» al final; la paginación va dentro
 * (`paginacion`, al pie de la `.ck-lista`); en el celular cada fila pasa a tarjeta.
 * `cols` es el grid-template-columns de las filas en escritorio. Las filas van como hijos:
 * `<div role="row" className="ck-fila">` con celdas `Celda` (o `.ck-fila__t`) y `.ck-fila__acts`.
 * Con `seleccion`, la tabla lleva la columna de casillas: cada fila pone su `<Marca />` primero.
 */
export function Tabla({ etiqueta, cols, cabeceras, acciones = true, clase, seleccion, paginacion, children }: {
  etiqueta: string; cols: string; cabeceras: Cabecera[]; acciones?: boolean; clase?: string; seleccion?: SeleccionFilas;
  /** La paginación del kit: va dentro de la lista, al pie. */
  paginacion?: ReactNode;
  children: ReactNode;
}) {
  const s = seleccion;
  return (
    <>
      <div className="ck-filas-cont">
        <div className={cn('ck-filas filas-diferidas is-cols', !s && 'is-sinchk', clase)} role="table" aria-label={etiqueta}
          style={{ '--filas-cols': s ? `var(--filas-chk, 2rem) ${cols}` : cols } as CSSProperties}>
          <div className="ck-fila is-cab" role="row">
            {s && <><label className="ck-fila__chk" role="columnheader"><input type="checkbox" aria-label="Elegir toda la página" checked={s.todos}
              ref={(el) => { if (el) el.indeterminate = s.parcial; }} onChange={s.alternar} /></label>
              <span className="ck-fila__cab-tarj" aria-hidden="true">Elegir toda la página</span></>}
            {cabeceras.map((c, i) => {
              const t = typeof c === 'string' ? c : c.texto, num = typeof c !== 'string' && c.num;
              return <span key={`${i}-${t}`} role="columnheader" className={cn(num && 'text-right')}>{t}</span>;
            })}
            {acciones && <span role="columnheader" className="ck-fila__acts">Acciones</span>}
          </div>
          {children}
        </div>
      </div>
      {paginacion}
    </>
  );
}

/** Casilla de una fila (primera celda cuando la tabla lleva `seleccion`). */
export function Marca({ marcada, alternar, etiqueta }: { marcada: boolean; alternar: () => void; etiqueta: string }) {
  return <label className="ck-fila__chk" role="cell"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={etiqueta} /></label>;
}

/**
 * Celda con su etiqueta (visible solo cuando la fila es tarjeta, en el celular). Con `num`, cifra a la derecha. Con
 * `libre`, la celda no toma el texto de una línea de la tabla y el módulo arma su interior con `clase` (PACS, 26-dic-2026).
 */
export function Celda({ etiqueta, clase, num, libre, principal, children }: {
  etiqueta: string; clase?: string; num?: boolean; libre?: boolean;
  /** La celda principal de la fila (la que encabeza la tarjeta en el celular); su etiqueta no se muestra. */
  principal?: boolean; children: ReactNode;
}) {
  return <div className={cn(principal && 'ck-fila__main', libre || principal ? 'min-w-0' : 'ck-fila__t items-start', num && NUM, clase)} role="cell">
    {!principal && <span className="ck-fila__lbl">{etiqueta}</span>}{children}</div>;
}
