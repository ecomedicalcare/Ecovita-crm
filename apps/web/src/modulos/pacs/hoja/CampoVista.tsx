import { useEffect, useState } from 'react';
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { CLAVES_DATO, fueraDeRango, llenado, textoDeCampo, type CampoPacs } from '@ecovita/shared';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { EditorCampo } from './EditorCampo';
import { irACampo } from './extensiones';

/**
 * inf-2 (plan §A3): un campo dentro de la hoja. Ámbar si falta llenarlo, subrayado si ya está, gris si es un dato del
 * estudio. Al elegirlo (clic o Tab) se abre su ventanita para llenarlo; Enter pasa al siguiente y Escape vuelve al
 * texto. En solo lectura es texto quieto. Los colores sobre la hoja salen de la utilidad hoja-informe (data-estado).
 */
export function CampoVista({ node, selected, editor, updateAttributes, getPos }: ReactNodeViewProps) {
  const c = node.attrs.campo as CampoPacs | null;
  const editable = !!c && editor.isEditable && c.t !== 'dato';
  const [abierto, setAbierto] = useState(false);
  useEffect(() => { if (selected && editable) setAbierto(true); }, [selected, editable]);
  if (!c) return <NodeViewWrapper as="span" />;
  const estado = c.t === 'dato' ? 'dato' : !llenado(c) ? 'pendiente' : fueraDeRango(c) ? 'rango' : 'lleno';
  const salir = (siguiente: boolean) => {
    setAbierto(false);
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (siguiente && irACampo(editor, false, true)) return;
    if (pos !== undefined) editor.chain().focus().setTextSelection(pos + node.nodeSize).run();
  };
  const titulo = c.t === 'dato' ? `${CLAVES_DATO[c.k]}: se llena solo con los datos del estudio` : c.et ?? (estado === 'pendiente' ? 'Falta llenar este campo' : undefined);
  return (
    <NodeViewWrapper as="span" className="inline">
      <Popover open={abierto && editable} onOpenChange={(o) => { if (!o) salir(false); }}>
        <PopoverAnchor asChild>
          <span data-estado={estado} title={titulo} onClick={() => editable && setAbierto(true)} className="campo-hoja cursor-pointer rounded-sm px-1 whitespace-nowrap">
            {textoDeCampo(c)}{(c.t === 'lista' || c.t === 'numero' || c.t === 'medida3d') && editable ? ' ▾' : ''}
          </span>
        </PopoverAnchor>
        {editable && (
          <PopoverContent align="start" className="w-auto max-w-80" onCloseAutoFocus={(e) => e.preventDefault()}>
            <EditorCampo campo={c} onCambiar={(campo) => updateAttributes({ campo })} onListo={salir} />
          </PopoverContent>
        )}
      </Popover>
    </NodeViewWrapper>
  );
}
