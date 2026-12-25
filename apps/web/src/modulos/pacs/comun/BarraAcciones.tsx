import type { ReactNode } from 'react';
import { AccionesCabecera, type ItemMenu } from '@/kit';
import { cn } from '@/lib/utils';

/** Tono del punto de estado: guardado, por guardar, error o guardando. */
export type TonoBarra = 'ok' | 'warn' | 'danger' | 'busy' | 'muted';
const PUNTO: Record<TonoBarra, string> = {
  ok: 'bg-ok', warn: 'bg-aviso', danger: 'bg-destructive', busy: 'bg-primary animate-pulse motion-reduce:animate-none', muted: 'bg-muted-foreground',
};

/**
 * Barra fija de acciones de PACS (decisión 4 de twm-pacs-b): la misma en el informe, el nuevo estudio y el editor de
 * plantilla. A la izquierda el estado (punto y texto) y una nota opcional; a la derecha los botones. En el celular solo
 * queda a la vista la acción principal (la `primary` o la que lleve `data-principal`) y lo demás va al «⋯» (`celular`).
 */
export function BarraAcciones({ etiqueta, estado, nota, extra, celular, children }: {
  etiqueta: string;
  estado?: { tono: TonoBarra; txt: ReactNode };
  /** Ayuda corta (atajo de teclado…): solo en tablet y escritorio. */
  nota?: ReactNode;
  /** Un control junto a los botones (interruptor…); en el celular baja a su propia fila. */
  extra?: ReactNode;
  celular: ItemMenu[];
  children: ReactNode;
}) {
  return (
    <div className="ck-barra-fija" role="region" aria-label={etiqueta}>
      {(estado || nota) && (
        <div className="inline-flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-muted-foreground" aria-live="polite">
          {estado && <span className={cn('size-2 flex-none rounded-full', PUNTO[estado.tono])} aria-hidden="true" />}
          {estado && <span className="min-w-0 break-words">{estado.txt}</span>}
          {nota && <span className="font-normal max-md:hidden">{nota}</span>}
        </div>
      )}
      <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2 max-md:w-full">
        {extra && <div className="max-md:hidden">{extra}</div>}
        <AccionesCabecera celular={celular} className="ml-auto max-md:w-full max-md:[&>.ck-btn]:flex-1">{children}</AccionesCabecera>
      </div>
    </div>
  );
}

/** Atajo de teclado dentro de la nota: <Tecla>Ctrl</Tecla>+<Tecla>S</Tecla>. */
export function Tecla({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border px-1 font-sans text-xs">{children}</kbd>;
}
