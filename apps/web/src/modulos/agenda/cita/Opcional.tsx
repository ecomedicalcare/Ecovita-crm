import { useId, type ReactNode } from 'react';
import { Interruptor } from '@/kit';
import { Label } from '@/components/ui/label';

/** Una opción de sí o no en fila: el texto a la izquierda y el interruptor del kit a la derecha. */
export function Opcional({
  etiqueta,
  detalle,
  marcado,
  deshabilitado,
  onCambiar,
}: {
  etiqueta: string;
  detalle?: ReactNode;
  marcado: boolean;
  deshabilitado?: boolean;
  onCambiar: (on: boolean) => void;
}) {
  const i = useId();
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 py-1">
      <Label htmlFor={i} className="flex min-w-0 flex-col items-start gap-0.5 text-sm font-normal">
        <span className="break-words">{etiqueta}</span>
        {detalle && <small className="text-xs text-muted-foreground">{detalle}</small>}
      </Label>
      <Interruptor id={i} checked={marcado} disabled={deshabilitado} onChange={(e) => onCambiar(e.target.checked)} />
    </div>
  );
}
