import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { PASOS } from './useReserva';

/** Avance de la reserva: los pasos hechos se pueden volver a abrir; los que faltan, no. */
export function Pasos({ paso, abrir }: { paso: number; abrir: (n: number) => void }) {
  return (
    <ol aria-label="Pasos de la reserva" className="m-0 grid list-none grid-cols-4 gap-1.5 p-0">
      {PASOS.map((t, i) => {
        const hecho = i < paso, actual = i === paso;
        return (
          <li key={t} className="min-w-0">
            <button
              type="button"
              disabled={!hecho}
              aria-current={actual ? 'step' : undefined}
              onClick={() => abrir(i)}
              className={cn(
                'grid w-full min-w-0 justify-items-center gap-1 rounded-lg px-1 py-1.5 text-center text-xs font-semibold text-muted-foreground transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default',
                hecho && 'cursor-pointer hover:bg-muted',
                actual && 'text-foreground',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-7 place-items-center rounded-full border border-border bg-card tabular-nums [&_svg]:size-4',
                  (hecho || actual) && 'border-primary bg-primary text-primary-foreground',
                )}
              >
                {hecho ? <Icono n="check" /> : i + 1}
              </span>
              <span className="w-full break-words max-xs:sr-only">{t}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
