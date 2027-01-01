import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Lista de filas con barra proporcional (paneles «Resumen»): nombre, barra y cifra alineados en cada fila. Una fila con
 * `a` es un enlace y con `onClick` un botón; el color de la barra es el acento salvo que se pase uno semántico.
 */
export interface FilaBarra { clave: string | number; etiqueta: ReactNode; n: number; texto?: ReactNode; extra?: ReactNode; color?: string; a?: string; onClick?: () => void; titulo?: string }

// La fila que se toca (ACTIVA) mide al menos 44 px en pantallas táctiles (E5, auditoría de Configuración del 31-dic-2026)
const FILA = 'flex w-full min-w-0 items-center gap-2 rounded-md border-0 bg-transparent px-2 py-1 text-left text-sm text-inherit no-underline';
const ACTIVA = 'cursor-pointer pointer-coarse:min-h-11 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';

/** `completa`: el nombre largo va en varias líneas en lugar de cortarse (diagnósticos). */
export function ListaBarras({ filas, vacio, etiqueta, completa }: { filas: FilaBarra[]; vacio: ReactNode; etiqueta?: string; completa?: boolean }) {
  if (!filas.length) return <p className="m-0 text-sm text-muted-foreground">{vacio}</p>;
  const max = Math.max(1, ...filas.map((f) => f.n));
  return (
    <ol className="m-0 grid min-w-0 list-none grid-cols-1 gap-1 p-0" aria-label={etiqueta}>
      {filas.map((f) => {
        const cuerpo = <>
          <span className={`min-w-0 flex-1 ${completa ? 'xxs:basis-32 wrap-break-word' : 'truncate'}`}>{f.etiqueta}</span>{f.extra}
          <span className="ck-bar flex-none" aria-hidden="true"><i style={{ width: `${Math.round((f.n / max) * 100)}%`, background: f.color }} /></span>
          <b className="min-w-8 text-right tabular-nums">{f.texto ?? f.n}</b>
        </>;
        return <li key={f.clave} className="min-w-0">{f.a ? <Link className={`${FILA} ${ACTIVA}`} to={f.a} title={f.titulo}>{cuerpo}</Link>
          : f.onClick ? <button type="button" className={`${FILA} ${ACTIVA}`} onClick={f.onClick} title={f.titulo}>{cuerpo}</button>
            : <div className={completa ? `${FILA} xxs:flex-wrap xxs:justify-end` : FILA}>{cuerpo}</div>}</li>;
      })}
    </ol>
  );
}

/** Leyenda de colores bajo una gráfica (punto de color, nombre y cifra). */
export function Leyenda({ items }: { items: { etiqueta: ReactNode; valor?: ReactNode; color: string }[] }) {
  return <div className="ck-legend">{items.map((x, i) => <span key={i} style={{ ['--k' as string]: x.color }}>{x.etiqueta}{x.valor !== undefined && <> <b>{x.valor}</b></>}</span>)}</div>;
}
