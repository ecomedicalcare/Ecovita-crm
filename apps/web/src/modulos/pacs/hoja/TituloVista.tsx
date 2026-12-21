import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { SECCIONES_INFORME } from '@ecovita/shared';
import { Numero } from '../informe/Numero';

/**
 * inf-2: título fijo de una sección dentro de la hoja (no se escribe ni se borra): número, nombre y si es obligatoria
 * u opcional. Lleva `data-titulo` para que el índice lleve hasta él.
 */
export function TituloVista({ node }: ReactNodeViewProps) {
  const i = SECCIONES_INFORME.findIndex((s) => s.k === node.attrs.seccion), s = SECCIONES_INFORME[i];
  return (
    <NodeViewWrapper as="h2" contentEditable={false} data-titulo={s?.k} className="mt-6 mb-2 flex scroll-mt-24 items-center gap-2 border-b pb-2 text-sm font-bold tracking-wide uppercase select-none first:mt-0">
      <Numero n={i + 1} />{s?.t}
      {s?.req ? <span data-req aria-label="obligatoria">*</span> : <span className="ml-auto text-xs font-normal tracking-normal normal-case opacity-60">opcional</span>}
    </NodeViewWrapper>
  );
}
