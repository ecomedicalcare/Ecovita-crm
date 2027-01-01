import { cn } from '@/lib/utils';

/**
 * Barra del día (1-ene-2027, «En vivo» y el Panel TV): las citas de hoy, cada una en su paso, como una barra apilada
 * de izquierda a derecha en el orden en que se lee el día (atendidos → en atención → en sala → por llegar → no
 * vinieron). Colores semánticos del kit; cada tramo crece desde la izquierda la primera vez (utilidad tramo-vivo,
 * sin movimiento si se pidió reducirlo). Con `leyenda`, debajo va cada paso con su número.
 */
export type PasosDia = {
  completada: number;
  en_atencion: number;
  en_sala: number;
  por_llegar: number;
  no_show: number;
};

export const TRAMOS_DIA = [
  { k: 'completada', t: 'Atendidos', fill: 'fill-ok', bg: 'bg-ok' },
  { k: 'en_atencion', t: 'En atención', fill: 'fill-info', bg: 'bg-info' },
  { k: 'en_sala', t: 'En sala', fill: 'fill-aviso', bg: 'bg-aviso' },
  { k: 'por_llegar', t: 'Por llegar', fill: 'fill-muted-foreground/35', bg: 'bg-muted-foreground/35' },
  { k: 'no_show', t: 'No vinieron', fill: 'fill-destructive', bg: 'bg-destructive' },
] as const;

export function BarraDia({
  pasos,
  leyenda = true,
  grande = false,
  className,
}: {
  pasos: PasosDia;
  leyenda?: boolean;
  grande?: boolean;
  className?: string;
}) {
  const total = Math.max(
    1,
    TRAMOS_DIA.reduce((a, t) => a + pasos[t.k], 0),
  );
  let x = 0;
  const partes = TRAMOS_DIA.map((t) => {
    const v = pasos[t.k],
      p = (v / total) * 100,
      r = { ...t, v, x, p };
    x += p;
    return r;
  });
  return (
    <div className={cn('grid min-w-0 gap-3', className)}>
      <svg
        className={cn('block w-full overflow-hidden rounded-full bg-muted', grande ? 'h-7' : 'h-4')}
        role="img"
        aria-label={`Citas de hoy: ${
          partes
            .filter((p) => p.v)
            .map((p) => `${p.t} ${p.v}`)
            .join(', ') || 'ninguna'
        }`}
      >
        {partes
          .filter((p) => p.v)
          .map((p) => (
            <rect key={p.k} className={cn('tramo-vivo', p.fill)} x={`${p.x}%`} width={`${p.p}%`} height="100%" />
          ))}
      </svg>
      {leyenda && (
        <ul
          className={cn(
            'm-0 grid list-none gap-2 p-0',
            grande ? 'grid-cols-5 max-md:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5',
          )}
        >
          {partes.map((p) => (
            <li
              key={p.k}
              className={cn('grid min-w-0 gap-1 rounded-xl bg-muted/50', grande ? 'px-4 py-3' : 'px-3 py-2')}
            >
              <span
                className={cn('flex min-w-0 items-center gap-2 text-muted-foreground', grande ? 'text-lg' : 'text-xs')}
              >
                <i className={cn('flex-none rounded-full', grande ? 'size-3' : 'size-2', p.bg)} aria-hidden="true" />
                {p.t}
              </span>
              <b
                className={cn(
                  'leading-none font-extrabold text-foreground tabular-nums',
                  grande ? 'text-4xl' : 'text-xl',
                )}
              >
                {p.v.toLocaleString('es-DO')}
              </b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
