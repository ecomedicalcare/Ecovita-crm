import type { ReactNode } from 'react';

/**
 * Rejilla del documento (editor y vista): el contenido a la izquierda y, a la derecha, el total y la vista previa, fijos al
 * bajar y sin barra. En pantallas medianas la columna lateral pasa abajo. El contenido es un contenedor («vtdoc»): las
 * líneas se acomodan a su ancho real, no al de la ventana, y nunca se meten debajo del total.
 */
export function Rejilla({ lateral, children }: { lateral: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-vt-doc">
      <div className="@container/vtdoc grid min-w-0 grid-cols-1 gap-4 *:min-w-0">{children}</div>
      <div className="grid min-w-0 content-start gap-4 scroll-oculto xl:vt-pegado">{lateral}</div>
    </div>
  );
}
