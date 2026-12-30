import { cn } from '@/lib/utils';
import { FOCO } from './tonos';

/**
 * Barra por tramos (res-7, Carlos 14-dic-2026: la «segment bar»): «Paso N de M» con el número que rueda al cambiar, el
 * nombre del paso en el acento, un tramo por paso que se llena en vivo y «X % completado» debajo. Los tramos hechos son
 * botones para volver a ese paso. `avance` (0 a 1) es lo hecho dentro del paso abierto: llena su tramo mientras se elige
 * o se escribe. Sin movimiento si se pidió reducirlo (sistema o Personalizar).
 */
type Props = {
  pasos: readonly string[];
  /** Índice del paso abierto (desde 0). */
  actual: number;
  /** Lo hecho dentro del paso abierto, de 0 a 1. */
  avance?: number;
  abrir?: (n: number) => void;
  etiqueta?: string;
  className?: string;
  /** Palabras de la barra en otro idioma (la reserva en inglés); por defecto en español. */
  textos?: { paso: string; de: string; completado: string };
};

const entre = (v: number) => Math.min(1, Math.max(0, v));

const ES = { paso: 'Paso', de: 'de', completado: 'completado' };

export function BarraTramos({ pasos, actual, avance = 0, abrir, etiqueta = 'Pasos', className, textos = ES }: Props) {
  const n = pasos.length;
  const dentro = entre(avance);
  const total = Math.round(((actual + dentro) / n) * 100);
  const lleno = (i: number) => (i < actual ? 1 : i === actual ? dentro : 0);

  return (
    <nav aria-label={etiqueta} className={cn('grid gap-2 pointer-coarse:gap-0', className)}>
      <p
        aria-live="polite"
        className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground"
      >
        <span className="inline-flex items-baseline whitespace-pre">
          {`${textos.paso} `}
          {/* El número entra rodando desde abajo cada vez que cambia (la clave lo vuelve a montar) */}
          <span className="inline-grid overflow-hidden">
            <span key={actual} className="text-foreground tabular-nums animable:animate-rodar">
              {actual + 1}
            </span>
          </span>
          {` ${textos.de} ${n}`}
        </span>
        <span className="min-w-0 font-semibold break-words text-primary dark:text-primary-claro">{pasos[actual]}</span>
      </p>
      <ol className="m-0 grid list-none auto-cols-fr grid-flow-col gap-2 p-0">
        {pasos.map((t, i) => {
          const hecho = i < actual;
          const puede = !!abrir && hecho;
          return (
            <li key={t} aria-current={i === actual ? 'step' : undefined} className="grid min-w-0">
              <button
                type="button"
                disabled={!puede}
                onClick={() => abrir?.(i)}
                aria-label={`${t}${hecho ? ' (hecho, volver a este paso)' : i === actual ? ' (paso actual)' : ''}`}
                className={cn(
                  'grid min-w-0 cursor-pointer content-center rounded-full py-2 disabled:cursor-default pointer-coarse:-my-1 pointer-coarse:min-h-12',
                  puede && 'group',
                  FOCO,
                )}
              >
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-border">
                  {/* El ancho es un dato, no un estilo: escala el tramo completo desde la izquierda */}
                  <span
                    className="block h-full origin-left rounded-full bg-primary bg-degradado group-hover:opacity-80 animable:transition-transform animable:duration-500 animable:ease-suave"
                    style={{ transform: `scaleX(${lleno(i)})` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="m-0 text-xs text-muted-foreground">
        <b className="font-semibold text-foreground tabular-nums">{total} %</b> {textos.completado}
      </p>
    </nav>
  );
}
