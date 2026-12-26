import type { ReactNode } from 'react';
import { BotonEnlace, Celda, CeldaAcciones, Fila, Lista, Tabla, Vacio } from '@/kit';

/**
 * Tabla de un reporte con la tabla del kit (la de Órdenes, columna «Acciones»): la primera columna es el nombre y las
 * de cifras van a la derecha. Las columnas cambian con la vista, así que el ancho de cada una se arma aquí.
 */
export type ColRep<T> = [string, (x: T) => ReactNode, boolean?];

export function TablaRep<T>({ titulo, filas, cols, llave, accion, vacio = 'Sin datos en este período', antes }: {
  titulo: string; filas: T[]; cols: ColRep<T>[]; llave: (x: T, i: number) => string | number; accion?: (x: T) => ReactNode; vacio?: string;
  /** Lo que va arriba de la tabla, dentro de la lista (título y tramos de la antigüedad). */
  antes?: ReactNode;
}) {
  const anchos = `minmax(11rem, 1.6fr) repeat(${Math.max(1, cols.length - 1)}, minmax(6.5rem, 1fr)) 10rem`;
  return (
    <Lista etiqueta={titulo}>
      {antes}
      {!filas.length ? <Vacio icono="inbox" titulo={vacio} /> : (
        <Tabla etiqueta={titulo} cols={anchos} cabeceras={cols.map(([t, , n]) => ({ texto: t, num: !!n }))}>
          {filas.map((x, i) => (
            <Fila key={llave(x, i)}>
              {cols.map(([t, val, n]) => <Celda key={t} etiqueta={t} num={n}><span>{val(x)}</span></Celda>)}
              <CeldaAcciones>{accion?.(x) ?? <span className="text-muted-foreground" aria-label="Sin acción">—</span>}</CeldaAcciones>
            </Fila>))}
        </Tabla>
      )}
    </Lista>
  );
}

/** Botón de la columna «Acciones» que abre el registro en su módulo. */
export const Abrir = ({ to, icono, children }: { to: string; icono: string; children: ReactNode }) => (
  <BotonEnlace variante="ghost" tamano="sm" icono={icono} href={to}>{children}</BotonEnlace>
);
