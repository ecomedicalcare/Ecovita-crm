import { Icono } from '@/kit/Icono';
import { cn } from '@/lib/utils';
import { ANTETITULO } from './Bloques';
import { FOCO } from './tonos';

/**
 * Avance de un proceso en tramos (res-2, maqueta A de la reserva): «Paso N de M · nombre», una barra por paso y el nombre
 * debajo. Los pasos hechos se pueden volver a abrir; el actual y los que faltan, no. El rótulo se anuncia al cambiar.
 */
export function Pasos({
  pasos,
  actual,
  abrir,
  etiqueta = 'Pasos',
  className,
}: {
  pasos: readonly string[];
  /** Índice del paso abierto (desde 0). */
  actual: number;
  abrir?: (n: number) => void;
  etiqueta?: string;
  className?: string;
}) {
  return (
    <nav aria-label={etiqueta} className={cn('grid gap-2', className)}>
      <p aria-live="polite" className={cn(ANTETITULO, 'm-0')}>
        Paso {actual + 1} de {pasos.length} · {pasos[actual]}
      </p>
      <ol className="m-0 grid list-none auto-cols-fr grid-flow-col gap-2 p-0">
        {pasos.map((t, i) => {
          const hecho = i < actual,
            ahora = i === actual;
          return (
            <li key={t} className="min-w-0">
              <button
                type="button"
                disabled={!hecho || !abrir}
                aria-current={ahora ? 'step' : undefined}
                onClick={() => abrir?.(i)}
                className={cn(
                  'grid w-full min-w-0 gap-2 rounded-md py-2 text-left text-xs text-muted-foreground transition-colors disabled:cursor-default pointer-coarse:min-h-12',
                  hecho && abrir && 'cursor-pointer hover:text-foreground',
                  ahora && 'font-semibold text-foreground',
                  FOCO,
                )}
              >
                <span
                  aria-hidden
                  className={cn('h-1 rounded-full', hecho ? 'bg-primary' : ahora ? 'bg-primary/60' : 'bg-border')}
                />
                <span className="inline-flex min-w-0 items-center gap-2 break-words max-sm:sr-only">
                  {hecho && <Icono n="check" className="size-4 flex-none" />}
                  {t}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
