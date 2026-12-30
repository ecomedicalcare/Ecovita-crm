import { t } from './idioma';
import { useEffect, useRef } from 'react';
import type { SemanaReserva } from '@ecovita/shared';
import { Icono, useDesvanecer } from '@/kit';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ELEGIDO } from '@/components/ecognia/Chips';
import { FOCO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { deIso, diaCorto, diaLargo, mesDe } from './fechas';

/**
 * res-2: la semana de la reserva, con cuántos turnos libres tiene cada día (res-7: «turnos», no «horas»). Los días sin turnos quedan apagados y lo dicen
 * con texto (no solo con el color). Las flechas cambian de semana dentro de los días que permite la clínica.
 */
export function Semana({
  desde,
  datos,
  cargando,
  fecha,
  elegir,
  antes,
  despues,
}: {
  desde: string;
  datos: SemanaReserva | undefined;
  cargando: boolean;
  fecha: string;
  elegir: (f: string) => void;
  antes: (() => void) | null;
  despues: (() => void) | null;
}) {
  const fila = useRef<HTMLDivElement>(null);
  // res-5 (C3): el borde se desvanece mientras quedan días escondidos de ese lado (se ve que la semana sigue)
  useDesvanecer(fila);
  // res-3: en celular la fila se desliza; el día elegido se trae a la vista solo de lado (sin mover la página).
  useEffect(() => {
    const caja = fila.current,
      dia = caja?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!caja || !dia) return;
    const izq = dia.offsetLeft - caja.offsetLeft,
      der = izq + dia.offsetWidth;
    if (izq < caja.scrollLeft || der > caja.scrollLeft + caja.clientWidth) caja.scrollTo({ left: izq - 8 });
  }, [fecha, datos]);
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-sm font-semibold first-letter:uppercase">{mesDe(desde)}</p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            className="pointer-coarse:size-12"
            aria-label={t('Semana anterior')}
            disabled={!antes}
            onClick={() => antes?.()}
          >
            <Icono n="chevron-left" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="pointer-coarse:size-12"
            aria-label={t('Semana siguiente')}
            disabled={!despues}
            onClick={() => despues?.()}
          >
            <Icono n="chevron-right" />
          </Button>
        </div>
      </div>
      <div ref={fila} role="group" aria-label="Día" className="flex snap-x gap-2 overflow-x-auto pb-2">
        {/* BTN-4 (res-7): con error no queda el esqueleto fijo; el aviso de abajo trae «Reintentar» */}
        {!datos
          ? cargando &&
            Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-20 min-w-16 flex-1 rounded-lg" />)
          : datos.dias.map((d) => {
              const elegido = d.fecha === fecha,
                libre = d.libres > 0;
              return (
                <button
                  key={d.fecha}
                  type="button"
                  aria-pressed={elegido}
                  disabled={!libre}
                  onClick={() => elegir(d.fecha)}
                  aria-label={`${diaLargo(d.fecha)}: ${libre ? `${d.libres} ${t(d.libres === 1 ? 'turno libre' : 'turnos libres')}` : t(d.mensaje || 'sin turnos libres')}`}
                  className={cn(
                    'grid min-h-20 min-w-16 flex-1 snap-start content-center justify-items-center gap-2 rounded-lg border p-2 text-center transition-colors max-sm:min-h-24',
                    elegido ? cn(ELEGIDO, 'inset-ring-1 inset-ring-primary') : 'border-border bg-card hover:bg-muted',
                    'disabled:cursor-default disabled:bg-transparent disabled:opacity-50 disabled:hover:bg-transparent',
                    FOCO,
                  )}
                >
                  <span className="text-xs text-muted-foreground uppercase">{diaCorto(d.fecha)}</span>
                  <b className="text-lg leading-none tabular-nums">{deIso(d.fecha).getDate()}</b>
                  <span
                    className={cn(
                      'text-xs',
                      libre ? 'font-semibold text-primary dark:text-primary-claro' : 'text-muted-foreground',
                    )}
                  >
                    {libre ? (
                      <>
                        <span className="grid leading-none sm:hidden">
                          <span>{d.libres}</span>
                          <span className="font-normal">{t(d.libres === 1 ? 'turno' : 'turnos')}</span>
                        </span>
                        <span className="max-sm:hidden">
                          {d.libres} {t(d.libres === 1 ? 'turno' : 'turnos')}
                        </span>
                      </>
                    ) : (
                      t('Sin turnos')
                    )}
                  </span>
                </button>
              );
            })}
      </div>
    </div>
  );
}
