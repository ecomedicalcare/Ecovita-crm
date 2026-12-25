import type { ReactNode } from 'react';
import { Icono } from '@/kit';

/** Grupo con título dentro del panel: sin caja propia (el panel ya le pone una a cada sección; nada de cajas dentro de cajas). */
export function Bloque({ titulo, icono, extra, children }: { titulo: string; icono: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 flex min-w-0 items-center gap-2 text-sm font-semibold [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground"><Icono n={icono} /> {titulo}</h3>
        {extra}
      </div>
      {children}
    </div>
  );
}
