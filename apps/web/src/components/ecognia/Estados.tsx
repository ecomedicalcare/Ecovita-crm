import { cn } from '@/lib/utils';
import { Icono } from '@/kit/Icono';
import { FOCO, SUAVE, TEXTO, type Tono } from './tonos';

/**
 * Estado de un renglón en dos o tres botones con su tono (Parte B, Evaluación médica, 25-dic-2026): «Sí / Niega» de los
 * antecedentes, «Aplicada / Pendiente / Negado» de las vacunas. Se diferencia de `Alternar` en que puede quedar sin marcar:
 * un segundo toque lo deja «sin dato» (llega `''`). Deshabilitado sigue legible: muestra lo registrado.
 */
export interface OpcionEstado<T extends string> {
  valor: T;
  etiqueta: string;
  icono?: string;
  tono?: Tono;
}

export function Estados<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
  deshabilitado,
  className,
}: {
  etiqueta: string;
  opciones: readonly OpcionEstado<T>[];
  valor: T | '';
  onCambiar: (v: T | '') => void;
  deshabilitado?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className={cn('flex max-w-full min-w-0 flex-wrap gap-2', className)}>
      {opciones.map((o) => {
        const on = o.valor === valor,
          tono: Tono = o.tono ?? 'neutro';
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={on}
            disabled={deshabilitado}
            onClick={() => onCambiar(on ? '' : o.valor)}
            className={cn(
              'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors disabled:cursor-default pointer-coarse:min-h-12 [&>svg]:size-3.5 [&>svg]:flex-none',
              on
                ? cn(SUAVE[tono], TEXTO[tono], 'border-current font-semibold')
                : 'border-border bg-card text-muted-foreground enabled:hover:bg-muted enabled:hover:text-foreground',
              FOCO,
            )}
          >
            {o.icono && <Icono n={o.icono} />}
            {o.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
