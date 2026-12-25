import type { ReactNode } from 'react';
import { Icono, Tarjeta } from '@/kit';
import { TITULO } from '../clases';

/** Una sección de la nota: ícono, número, título, para qué sirve y sus herramientas a la derecha. */
export function BloqueNota({ id, n, icono, titulo, hint, obligatorio, extra, children }: { id: string; n: number; icono: string; titulo: string; hint?: string; obligatorio?: boolean; extra?: ReactNode; children: ReactNode }) {
  return (
    <Tarjeta id={`sec-${id}`} data-sec={id} aria-labelledby={`sec-${id}-t`} clase="@container scroll-mt-44 gap-4 xl:scroll-mt-24">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 flex-1 basis-56 gap-1">
          <h2 id={`sec-${id}-t`} className={TITULO}><Icono n={icono} /><span className="min-w-0 break-words"><span className="text-muted-foreground tabular-nums">{n}.</span> {titulo}
            {obligatorio && <span className="text-destructive-texto" title="Obligatorio para firmar"> *<span className="sr-only">obligatorio para firmar</span></span>}</span></h2>
          {hint && <p className="m-0 text-sm text-muted-foreground">{hint}</p>}
        </div>
        {extra && <div className="flex min-w-0 flex-wrap items-center gap-2">{extra}</div>}
      </header>
      {children}
    </Tarjeta>
  );
}
