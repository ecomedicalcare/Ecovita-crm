import { useEditorState, type Editor } from '@tiptap/react';
import { NodeSelection } from '@tiptap/pm/state';
import { Alternar } from '../Alternar';
import { Boton } from '../Boton';
import type { ZonaDoc } from '@ecovita/shared';

/** doc-2: pasar el bloque elegido a otra zona (como en las referencias: la zona decide si se repite en cada hoja). */
export type MoverBloque = { opciones: { zona: ZonaDoc; txt: string }[]; fn: (destino: ZonaDoc, desde: number, hasta: number) => void };

/**
 * doc-1: ajustes del bloque elegido en el editor (imagen, línea o espacio): ancho, alineación, estilo o alto. Aparece
 * solo cuando hay uno seleccionado; el resto del formato está en la barra.
 */
const ALIN = [{ valor: 'izq', etiqueta: 'Izquierda' }, { valor: 'centro', etiqueta: 'Centro' }, { valor: 'der', etiqueta: 'Derecha' }];
const ESTILO = [{ valor: 'raya', etiqueta: 'Raya' }, { valor: 'puntos', etiqueta: 'Puntos' }, { valor: 'doble', etiqueta: 'Doble' }];

export function AjustesBloque({ editor, mover }: { editor: Editor; mover?: MoverBloque }) {
  const n = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const s = e.state.selection;
      if (!(s instanceof NodeSelection)) return null;
      // El bloque de primer nivel que lo contiene (una pieza dentro de columnas mueve las columnas completas)
      const arriba = s.$from.depth === 0, desde = arriba ? s.from : s.$from.before(1), hasta = arriba ? s.to : s.$from.after(1);
      return { tipo: s.node.type.name, a: s.node.attrs as Record<string, unknown>, desde, hasta };
    },
  });
  const movible = !!mover && ['sistemaDoc', 'imagenDoc'].includes(n?.tipo ?? '');
  if (!n || (!movible && !['imagenDoc', 'lineaDoc', 'espacioDoc'].includes(n.tipo))) return null;
  const poner = (attrs: Record<string, unknown>) => editor.chain().focus().updateAttributes(n.tipo, attrs).run();
  const paso = (campo: string, d: number, min: number, max: number) => poner({ [campo]: Math.min(max, Math.max(min, Number(n.a[campo]) + d)) });
  return (
    <div role="group" aria-label="Ajustes del bloque" className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm">
      {n.tipo === 'imagenDoc' && <>
        <span className="font-medium">Ancho {String(n.a.ancho)} mm</span>
        <Boton variante="ghost" tamano="sm" aria-label="Más angosta" onClick={() => paso('ancho', -4, 5, 200)}>−</Boton>
        <Boton variante="ghost" tamano="sm" aria-label="Más ancha" onClick={() => paso('ancho', 4, 5, 200)}>+</Boton>
        <Alternar etiqueta="Alineación de la imagen" opciones={ALIN} valor={String(n.a.alin)} onCambiar={(v) => poner({ alin: v })} />
      </>}
      {n.tipo === 'lineaDoc' && <Alternar etiqueta="Estilo de la línea" opciones={ESTILO} valor={String(n.a.estilo)} onCambiar={(v) => poner({ estilo: v })} />}
      {n.tipo === 'espacioDoc' && <>
        <span className="font-medium">Alto {String(n.a.alto)} mm</span>
        <Boton variante="ghost" tamano="sm" aria-label="Menos espacio" onClick={() => paso('alto', -2, 1, 100)}>−</Boton>
        <Boton variante="ghost" tamano="sm" aria-label="Más espacio" onClick={() => paso('alto', 2, 1, 100)}>+</Boton>
      </>}
      {movible && mover.opciones.map((o) => <Boton key={o.zona} variante="soft" tamano="sm" icono="arrow-right-left" onClick={() => mover.fn(o.zona, n.desde, n.hasta)}>{o.txt}</Boton>)}
    </div>
  );
}
