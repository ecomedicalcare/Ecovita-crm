import type { ReactNode } from 'react';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';

/** Fila de un hallazgo, un referido o un diagnóstico: su insignia, el texto con una nota debajo y las acciones al final. */
export function FilaHallazgo({ tono, insignia, icono, nota, acciones, apagada, children }: {
  tono: Tono; insignia: string; icono?: string; nota?: ReactNode; acciones?: ReactNode; apagada?: boolean; children: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-muted p-2">
      <Insignia tono={tono} icono={icono} className="flex-none">{insignia}</Insignia>
      <span className="grid min-w-0 flex-1 basis-48 gap-1 text-sm">
        <span className={cn('min-w-0 break-words', apagada && 'text-muted-foreground line-through')}>{children}</span>
        {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
      </span>
      {acciones && <span className="flex flex-wrap items-center gap-2">{acciones}</span>}
    </li>
  );
}
