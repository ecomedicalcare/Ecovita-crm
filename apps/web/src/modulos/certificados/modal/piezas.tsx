import type { ReactNode } from 'react';

/** Etiqueta de un `Interruptor` con su explicación debajo. */
export function ConDetalle({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <span className="grid min-w-0"><b className="text-sm font-semibold text-foreground">{titulo}</b><small className="text-xs font-normal text-muted-foreground">{children}</small></span>;
}
/** Dos secciones cortas lado a lado donde caben (Carlos, 22-nov-2026: compacto, dos columnas). */
export const PAR = 'grid min-w-0 grid-cols-1 items-start gap-x-4 gap-y-6 border-t border-border pt-4 lg:grid-cols-2';
/** Paciente o médico ya elegido. */
export const ELEGIDO = 'grid min-w-0 gap-0.5 rounded-md bg-muted px-3 py-2 text-sm';
