import { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { CLAVES_DATO, fueraDeRango, llenado, textoDeCampo, type CampoPacs } from '@ecovita/shared';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { EditorCampo } from './EditorCampo';
import { ConstructorCampo } from './ConstructorCampo';
import { irACampo } from './extensiones';

/**
 * inf-2 (plan §A3): un campo dentro de la hoja. Ámbar si falta llenarlo, subrayado si ya está, gris si es un dato del
 * estudio. Al elegirlo (clic o Tab) se abre su ventanita para llenarlo; Enter pasa al siguiente y Escape vuelve al
 * texto. En una plantilla (inf-3) se abre su constructor. En solo lectura es texto quieto. Los colores sobre la hoja salen de la utilidad hoja-informe (data-estado).
 */
export function CampoVista({ node, selected, editor, updateAttributes, getPos }: ReactNodeViewProps) {
  const c = node.attrs.campo as CampoPacs | null;
  const armar = editor.storage.campo.modo === 'plantilla';
  const editable = !!c && editor.isEditable && (armar || c.t !== 'dato');
  const [abierto, setAbierto] = useState(false);
  useEffect(() => { if (selected && editable) setAbierto(true); }, [selected, editable]);
  // Al abrirse (clic, Tab o Enter desde el anterior), el campo se trae a la vista dentro de la hoja: su ventanita va
  // pegada a él y, si el campo quedaba fuera o al borde del área visible, la ventanita también quedaba fuera y no se
  // podía tocar (lo veía la prueba inf-2 en pantallas bajas)
  const ancla = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ancla.current;
    if (!abierto || !editable || !el) return;
    // Si el campo está pegado a un borde (o fuera), se centra: la ventanita (~90 px) cabe abajo o arriba sin salirse
    const r = el.getBoundingClientRect();
    if (r.top < 120 || r.bottom > innerHeight - 160) el.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [abierto, editable]);
  if (!c) return <NodeViewWrapper as="span" />;
  const estado = c.t === 'dato' ? 'dato' : !llenado(c) ? 'pendiente' : fueraDeRango(c) ? 'rango' : 'lleno';
  const salir = (siguiente: boolean) => {
    setAbierto(false);
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (siguiente && irACampo(editor, false, true)) return;
    if (pos !== undefined) editor.chain().focus().setTextSelection(pos + node.nodeSize).run();
  };
  const quitar = () => {
    setAbierto(false);
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (pos !== undefined) editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run();
  };
  const titulo = c.t === 'dato' ? `${CLAVES_DATO[c.k]}: se llena solo con los datos del estudio` : c.et ?? (estado === 'pendiente' ? 'Falta llenar este campo' : undefined);
  return (
    <NodeViewWrapper as="span" className="inline">
      <Popover open={abierto && editable} onOpenChange={(o) => { if (!o) salir(false); }}>
        <PopoverAnchor asChild>
          <span ref={ancla} data-estado={estado} title={titulo} onClick={() => editable && setAbierto(true)} className="campo-hoja cursor-pointer rounded-sm px-1 whitespace-nowrap">
            {textoDeCampo(c)}{(c.t === 'lista' || c.t === 'numero' || c.t === 'medida3d') && editable ? ' ▾' : ''}
          </span>
        </PopoverAnchor>
        {editable && (
          <PopoverContent align="start" className="w-auto max-w-80" onCloseAutoFocus={(e) => e.preventDefault()} onFocusOutside={(e) => e.preventDefault()}>
            {armar
              ? <ConstructorCampo key={c.id} campo={c} onCambiar={(campo) => updateAttributes({ campo })} onListo={() => salir(false)} onQuitar={quitar} />
              : <EditorCampo campo={c} onCambiar={(campo) => updateAttributes({ campo })} onListo={salir} />}
          </PopoverContent>
        )}
      </Popover>
    </NodeViewWrapper>
  );
}
