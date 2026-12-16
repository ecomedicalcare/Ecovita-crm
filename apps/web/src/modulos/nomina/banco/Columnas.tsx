import { CAMPOS_DETALLE, CAMPOS_LOTE } from '@ecovita/shared';
import { Boton, BotonIcono, CampoControl } from '@/kit';
import { APOYO, TITULO } from '../clases';

/**
 * Lista editable de columnas de una línea del archivo (cabecera, empleado o totales): campo, título, ancho fijo con su
 * relleno y alineación, y el texto si es «Texto fijo». Se ordenan con subir y bajar (nada depende de arrastrar).
 */
// Sirve al banco (nom-6) y a las declaraciones (nom-7d): con `campos` se pasa el catálogo de la declaración
type Col = { campo: string; titulo: string; ancho: number; relleno: string; alinear: string; valor: string };
const NUEVA = { titulo: '', ancho: 0, relleno: 'espacios', alinear: 'izquierda', valor: '' } as const;

export function Columnas<C extends Col>({ titulo, ayuda, lote, fijo, cols, onCambiar, campos: propios }: {
  titulo: string; ayuda: string; lote: boolean; fijo: boolean; cols: C[]; onCambiar: (c: C[]) => void; campos?: [string, string][];
}) {
  const campos: [string, string][] = propios ?? Object.entries(lote ? CAMPOS_LOTE : CAMPOS_DETALLE);
  const poner = (i: number, x: Partial<C>) => onCambiar(cols.map((k, j) => (j === i ? { ...k, ...x } : k)));
  const mover = (i: number, d: number) => {
    const n = [...cols], [k] = n.splice(i, 1);
    if (k) n.splice(i + d, 0, k);
    onCambiar(n);
  };
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className={TITULO}>{titulo}</legend>
      <p className={APOYO}>{ayuda}</p>
      {cols.map((k, i) => (
        <div key={i} className="flex min-w-0 flex-wrap items-end gap-2 rounded-md bg-muted p-4">
          <CampoControl etiqueta={`Columna ${i + 1}`}>
            <select className="ck-select" value={k.campo} onChange={(x) => poner(i, { campo: x.target.value } as Partial<C>)}>
              {campos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select></CampoControl>
          {k.campo === 'texto'
            ? <CampoControl etiqueta="Texto"><input className="ck-input" maxLength={60} value={k.valor} onChange={(x) => poner(i, { valor: x.target.value } as Partial<C>)} /></CampoControl>
            : <CampoControl etiqueta="Título"><input className="ck-input" maxLength={40} value={k.titulo} onChange={(x) => poner(i, { titulo: x.target.value } as Partial<C>)} /></CampoControl>}
          {fijo && <>
            <CampoControl etiqueta="Ancho"><input className="ck-input tabular-nums" type="number" inputMode="numeric" min={0} max={200} value={k.ancho}
              onChange={(x) => poner(i, { ancho: Math.max(0, Math.min(200, Number(x.target.value) || 0)) } as Partial<C>)} /></CampoControl>
            <CampoControl etiqueta="Relleno"><select className="ck-select" value={k.relleno} onChange={(x) => poner(i, { relleno: x.target.value } as Partial<C>)}>
              <option value="espacios">Espacios</option><option value="ceros">Ceros</option></select></CampoControl>
            <CampoControl etiqueta="Alinear"><select className="ck-select" value={k.alinear} onChange={(x) => poner(i, { alinear: x.target.value } as Partial<C>)}>
              <option value="izquierda">Izquierda</option><option value="derecha">Derecha</option></select></CampoControl>
          </>}
          <div className="flex gap-2">
            <BotonIcono icono="arrow-up" etiqueta={`Subir la columna ${i + 1}`} onClick={() => mover(i, -1)} disabled={i === 0} />
            <BotonIcono icono="arrow-down" etiqueta={`Bajar la columna ${i + 1}`} onClick={() => mover(i, 1)} disabled={i === cols.length - 1} />
            <BotonIcono icono="trash-2" etiqueta={`Quitar la columna ${i + 1}`} onClick={() => onCambiar(cols.filter((_, j) => j !== i))} />
          </div>
        </div>))}
      <Boton tamano="sm" icono="plus" className="self-start"
        onClick={() => onCambiar([...cols, { ...NUEVA, campo: propios ? (propios[0]?.[0] ?? 'texto') : lote ? 'total' : 'cuenta' } as unknown as C])}>Agregar columna</Boton>
    </fieldset>
  );
}
