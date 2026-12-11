import type { SemanaReserva } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ELEGIDO } from '@/components/ecognia/Chips';
import { FOCO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { deIso, diaCorto, diaLargo, mesDe } from './fechas';

/**
 * res-2: la semana de la reserva, con cuántas horas libres tiene cada día. Los días sin horas quedan apagados y lo dicen
 * con texto (no solo con el color). Las flechas cambian de semana dentro de los días que permite la clínica.
 */
export function Semana({ desde, datos, cargando, fecha, elegir, antes, despues }: {
  desde: string; datos: SemanaReserva | undefined; cargando: boolean; fecha: string; elegir: (f: string) => void;
  antes: (() => void) | null; despues: (() => void) | null;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-sm font-semibold first-letter:uppercase">{mesDe(desde)}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" className="pointer-coarse:size-12" aria-label="Semana anterior" disabled={!antes} onClick={() => antes?.()}><Icono n="chevron-left" /></Button>
          <Button variant="outline" size="icon" className="pointer-coarse:size-12" aria-label="Semana siguiente" disabled={!despues} onClick={() => despues?.()}><Icono n="chevron-right" /></Button>
        </div>
      </div>
      <div role="radiogroup" aria-label="Día" className="flex snap-x gap-2 overflow-x-auto pb-1">
        {cargando || !datos
          ? Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-20 min-w-16 flex-1 rounded-lg" />)
          : datos.dias.map((d) => {
              const elegido = d.fecha === fecha, libre = d.libres > 0;
              return (
                <button key={d.fecha} type="button" role="radio" aria-checked={elegido} disabled={!libre} onClick={() => elegir(d.fecha)}
                  aria-label={`${diaLargo(d.fecha)}: ${libre ? `${d.libres} horas libres` : d.mensaje || 'sin horas libres'}`}
                  className={cn(
                    'grid min-h-20 min-w-16 flex-1 snap-start content-center justify-items-center gap-1 rounded-lg border px-2 py-2 text-center transition-colors',
                    elegido ? cn(ELEGIDO, 'inset-ring-1 inset-ring-primary') : 'border-border bg-card hover:bg-muted',
                    'disabled:cursor-default disabled:bg-transparent disabled:opacity-50 disabled:hover:bg-transparent',
                    FOCO,
                  )}>
                  <span className="text-xs text-muted-foreground uppercase">{diaCorto(d.fecha)}</span>
                  <b className="text-lg leading-none tabular-nums">{deIso(d.fecha).getDate()}</b>
                  <span className={cn('text-xs', libre ? 'font-semibold text-primary dark:text-primary-claro' : 'text-muted-foreground')}>
                    {libre ? `${d.libres} ${d.libres === 1 ? 'hora' : 'horas'}` : 'Sin horas'}
                  </span>
                </button>
              );
            })}
      </div>
    </div>
  );
}
