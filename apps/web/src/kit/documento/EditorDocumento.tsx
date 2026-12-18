import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { Bloque, PiezaSistema, PlantillaDoc, ZonaDoc } from '@ecovita/shared';
import { PestanasGoo } from '../goo/PestanasGoo';
import { AjustesBloque } from './AjustesBloque';
import { BarraDocumento, type OpcionesBarra } from './BarraDocumento';
import { aBloques, docTipTap, type NodoTT } from './convertir';
import { extensionesDocumento } from './extensiones';

/**
 * doc-1 (docs/propuesta-doc1.md): editor de documentos por bloques con TipTap. Pestañas Encabezado · Cuerpo · Pie; cada
 * zona tiene su propio editor (y su propio deshacer). Entrega la plantilla en el formato guardado, nunca HTML. Se carga
 * aparte (perezoso) para no sumar peso al inicio (E1).
 */
const ZONAS: { valor: ZonaDoc; etiqueta: string }[] = [{ valor: 'encabezado', etiqueta: 'Encabezado' }, { valor: 'cuerpo', etiqueta: 'Cuerpo' }, { valor: 'pie', etiqueta: 'Pie' }];
export const RAIZ = 'min-h-48 rounded-md border border-border bg-background p-4 text-sm leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring '
  + '[&_h1]:my-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-semibold '
  + '[&_.ProseMirror-selectednode]:ring-2 [&_.ProseMirror-selectednode]:ring-ring';

export function Zona({ zona, inicial, onCambio, barra, etiqueta }: { zona: ZonaDoc; inicial: Bloque[]; onCambio: (z: ZonaDoc, b: Bloque[]) => void; barra?: OpcionesBarra; etiqueta?: string }) {
  const editor = useEditor({
    extensions: extensionesDocumento(),
    content: docTipTap(inicial),
    editorProps: { attributes: { class: RAIZ, 'aria-label': etiqueta ?? `Contenido del ${zona}`, role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => onCambio(zona, aBloques((e.getJSON() as NodoTT).content)),
  });
  if (!editor) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <BarraDocumento editor={editor} {...barra} />
      {barra?.modo !== 'texto' && <AjustesBloque editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
}

export function EditorDocumento({ valor, onCambio, piezas }: { valor: PlantillaDoc; onCambio: (p: PlantillaDoc) => void; piezas?: PiezaSistema[] }) {
  const [zona, setZona] = useState<ZonaDoc>('cuerpo');
  // El editor de cada zona arranca con lo que llega y después avisa cada cambio (no se reinicia al teclear)
  const [inicial] = useState(valor);
  const ultimo = useRef(valor);
  useEffect(() => { ultimo.current = valor; }, [valor]);
  const cambiar = (z: ZonaDoc, b: Bloque[]) => onCambio({ ...ultimo.current, [z]: b });
  const fondo = (z: ZonaDoc) => ({ valor: valor.pagina.fondos?.[z], poner: (v: string | null) => {
    const pg = ultimo.current.pagina, fondos = { ...pg.fondos, [z]: v ?? undefined };
    if (!v) delete fondos[z];
    onCambio({ ...ultimo.current, pagina: { ...pg, fondos } });
  } });
  return (
    <PestanasGoo etiqueta="Zonas del documento" activa={zona} onCambiar={(v) => setZona(v as ZonaDoc)} pestanas={ZONAS}
      paneles={Object.fromEntries(ZONAS.map((z) => [z.valor, <Zona key={z.valor} zona={z.valor} inicial={inicial[z.valor]} onCambio={cambiar} barra={{ piezas, fondo: fondo(z.valor) }} />]))} />
  );
}

/** doc-2: un solo cuadro de texto con formato y Datos (los cuerpos de las plantillas de texto, como los 6 certificados). */
export function EditorTexto({ inicial, onCambio, datos, etiqueta }: { inicial: Bloque[]; onCambio: (b: Bloque[]) => void; datos?: string[]; etiqueta: string }) {
  return <Zona zona="cuerpo" inicial={inicial} onCambio={(_, b) => onCambio(b)} barra={{ modo: 'texto', datos }} etiqueta={etiqueta} />;
}
