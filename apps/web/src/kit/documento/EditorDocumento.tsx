import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import type { Bloque, PiezaSistema, PlantillaDoc, ZonaDoc } from '@ecovita/shared';
import { PestanasGoo } from '../goo/PestanasGoo';
import { AjustesBloque, type MoverBloque } from './AjustesBloque';
import { BarraDocumento, type OpcionesBarra } from './BarraDocumento';
import { aBloques, docTipTap, type NodoTT } from './convertir';
import { extensionesDocumento } from './extensiones';

/**
 * doc-1 (docs/propuesta-doc1.md): editor de documentos por bloques con TipTap. Pestañas Encabezado · Cuerpo · Pie; cada
 * zona tiene su propio editor (y su propio deshacer). Entrega la plantilla en el formato guardado, nunca HTML. Se carga
 * aparte (perezoso) para no sumar peso al inicio (E1).
 */
const ZONAS: { valor: ZonaDoc; etiqueta: string }[] = [{ valor: 'encabezado', etiqueta: 'Encabezado' }, { valor: 'cuerpo', etiqueta: 'Cuerpo' }, { valor: 'pie', etiqueta: 'Pie' }];
/** doc-2: qué hace cada zona en el papel y a dónde se puede pasar un bloque desde ella. */
const AVISO: Record<ZonaDoc, string> = { encabezado: 'Se repite arriba en cada hoja.', cuerpo: 'Va una sola vez; si no cabe, sigue en la hoja siguiente.', pie: 'Se repite abajo en cada hoja.' };
const DESTINOS: Record<ZonaDoc, { zona: ZonaDoc; txt: string }[]> = {
  encabezado: [{ zona: 'cuerpo', txt: 'Pasar al cuerpo (una sola vez)' }, { zona: 'pie', txt: 'Pasar al pie (cada hoja)' }],
  cuerpo: [{ zona: 'encabezado', txt: 'Pasar al encabezado (cada hoja)' }, { zona: 'pie', txt: 'Pasar al pie (cada hoja)' }],
  pie: [{ zona: 'cuerpo', txt: 'Pasar al final del cuerpo (solo la última hoja)' }, { zona: 'encabezado', txt: 'Pasar al encabezado (cada hoja)' }],
};
export const RAIZ = 'min-h-48 rounded-md border border-border bg-background p-4 text-sm leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring '
  + '[&_h1]:my-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-semibold '
  + '[&_.ProseMirror-selectednode]:ring-2 [&_.ProseMirror-selectednode]:ring-ring';

/** Alto mínimo del cuadro: «linea» para un asunto, «corto» para un WhatsApp o un SMS (doc-5a). */
const ALTOS = { normal: 'min-h-48', corto: 'min-h-24', linea: 'min-h-12' } as const;
export type AltoZona = keyof typeof ALTOS;

export function Zona({ zona, inicial, onCambio, barra, etiqueta, aviso, mover, alto = 'normal' }: { zona: ZonaDoc; inicial: Bloque[]; onCambio: (z: ZonaDoc, b: Bloque[]) => void; barra?: OpcionesBarra; etiqueta?: string; aviso?: string; mover?: (destino: ZonaDoc, b: Bloque[]) => void; alto?: AltoZona }) {
  const [tocado, setTocado] = useState(false);
  const editor = useEditor({
    extensions: extensionesDocumento(),
    content: docTipTap(inicial),
    editorProps: { attributes: { class: RAIZ.replace('min-h-48', ALTOS[alto]), 'aria-label': etiqueta ?? `Contenido del ${zona}`, role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => onCambio(zona, aBloques((e.getJSON() as NodoTT).content)),
    // BTN-1 (doc-3): TipTap arranca con el primer bloque elegido; los ajustes y «Pasar al…» salen solo cuando la persona
    // entra al editor y elige un bloque, para que un toque no mueva algo que nadie escogió
    onFocus: () => setTocado(true),
  });
  if (!editor) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <BarraDocumento editor={editor} {...barra} />
      {aviso && <p className="m-0 text-sm text-muted-foreground">{aviso}</p>}
      {barra?.modo !== 'texto' && tocado && <AjustesBloque editor={editor} mover={mover && moverDe(editor, zona, mover)} />}
      <EditorContent editor={editor} />
    </div>
  );
}

/** Saca el bloque elegido de esta zona y lo entrega convertido a la zona de destino. */
function moverDe(editor: Editor, zona: ZonaDoc, mover: (destino: ZonaDoc, b: Bloque[]) => void): MoverBloque {
  return { opciones: DESTINOS[zona], fn: (destino, desde, hasta) => {
    const nodo = editor.state.doc.nodeAt(desde);
    if (!nodo) return;
    const b = aBloques([nodo.toJSON() as NodoTT]);
    editor.chain().deleteRange({ from: desde, to: hasta }).run();
    mover(destino, b);
  } };
}

export function EditorDocumento({ valor, onCambio, piezas }: { valor: PlantillaDoc; onCambio: (p: PlantillaDoc) => void; piezas?: PiezaSistema[] }) {
  const [zona, setZona] = useState<ZonaDoc>('cuerpo');
  // El editor de cada zona arranca con lo que llega y después avisa cada cambio (no se reinicia al teclear)
  const [inicial, setInicial] = useState(valor);
  const [claves, setClaves] = useState<Record<ZonaDoc, number>>({ encabezado: 0, cuerpo: 0, pie: 0 });
  const ultimo = useRef(valor);
  useEffect(() => { ultimo.current = valor; }, [valor]);
  const cambiar = (z: ZonaDoc, b: Bloque[]) => { ultimo.current = { ...ultimo.current, [z]: b }; onCambio(ultimo.current); };
  // Pasar un bloque a otra zona: va al final del cuerpo o al inicio del encabezado o del pie; esa zona se vuelve a abrir
  const mover = (destino: ZonaDoc, b: Bloque[]) => {
    const actual = ultimo.current[destino], nuevo = destino === 'cuerpo' ? [...actual, ...b] : [...b, ...actual];
    cambiar(destino, nuevo);
    setInicial(ultimo.current); setClaves((k) => ({ ...k, [destino]: k[destino] + 1 }));
  };
  // doc-2b: las franjas son de toda la hoja (se ofrecen en las tres zonas); quitar el color vuelve al de siempre
  const franjas = { valor: valor.pagina.franjas, poner: (v: string | null) => {
    const { franjas: _, fondos: __, ...pg } = ultimo.current.pagina;
    onCambio({ ...ultimo.current, pagina: v ? { ...pg, franjas: v as PlantillaDoc['pagina']['franjas'] } : pg });
  } };
  return (
    <PestanasGoo etiqueta="Zonas del documento" activa={zona} onCambiar={(v) => setZona(v as ZonaDoc)} pestanas={ZONAS}
      paneles={Object.fromEntries(ZONAS.map((z) => [z.valor, <Zona key={`${z.valor}-${claves[z.valor]}`} zona={z.valor} inicial={inicial[z.valor]} onCambio={cambiar} barra={{ piezas, franjas }} aviso={AVISO[z.valor]} mover={mover} />]))} />
  );
}

/** doc-2: un solo cuadro de texto con formato y Datos (los cuerpos de las plantillas de texto, como los 6 certificados). */
export function EditorTexto({ inicial, onCambio, datos, etiqueta, alto }: { inicial: Bloque[]; onCambio: (b: Bloque[]) => void; datos?: string[]; etiqueta: string; alto?: AltoZona }) {
  return <Zona zona="cuerpo" inicial={inicial} onCambio={(_, b) => onCambio(b)} barra={{ modo: 'texto', datos }} etiqueta={etiqueta} alto={alto} />;
}
