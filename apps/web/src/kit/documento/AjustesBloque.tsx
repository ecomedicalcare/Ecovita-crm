import { useEditorState, type Editor } from '@tiptap/react';
import { NodeSelection } from '@tiptap/pm/state';
import { Alternar } from '../Alternar';
import { Boton } from '../Boton';

/**
 * doc-1: ajustes del bloque elegido en el editor (imagen, línea o espacio): ancho, alineación, estilo o alto. Aparece
 * solo cuando hay uno seleccionado; el resto del formato está en la barra.
 */
const ALIN = [{ valor: 'izq', etiqueta: 'Izquierda' }, { valor: 'centro', etiqueta: 'Centro' }, { valor: 'der', etiqueta: 'Derecha' }];
const ESTILO = [{ valor: 'raya', etiqueta: 'Raya' }, { valor: 'puntos', etiqueta: 'Puntos' }, { valor: 'doble', etiqueta: 'Doble' }];

export function AjustesBloque({ editor }: { editor: Editor }) {
  const n = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const s = e.state.selection;
      return s instanceof NodeSelection ? { tipo: s.node.type.name, a: s.node.attrs as Record<string, unknown> } : null;
    },
  });
  if (!n || !['imagenDoc', 'lineaDoc', 'espacioDoc'].includes(n.tipo)) return null;
  const poner = (attrs: Record<string, unknown>) => editor.chain().focus().updateAttributes(n.tipo, attrs).run();
  const paso = (campo: string, d: number, min: number, max: number) => poner({ [campo]: Math.min(max, Math.max(min, Number(n.a[campo]) + d)) });
  return (
    <div role="group" aria-label="Ajustes del bloque" className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 p-2 text-sm">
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
    </div>
  );
}
