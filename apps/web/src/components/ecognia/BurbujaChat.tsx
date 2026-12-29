import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Un mensaje de chat (UI-IA-001, auditoría 29-dic-2026): la misma burbuja en la recepcionista de /reservar y en la bandeja
 * de Conversaciones. `propio` = lo escribió quien mira (a la derecha, con el acento suave); si no, a la izquierda en gris.
 */
export function BurbujaChat({
  propio,
  error,
  className,
  children,
}: {
  propio?: boolean;
  error?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        'm-0 max-w-full rounded-lg border px-4 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground',
        propio ? 'border-primary/25 bg-primary/10' : 'border-border bg-muted',
        error && 'border-destructive/30 text-destructive-texto',
        className,
      )}
    >
      {children}
    </p>
  );
}
