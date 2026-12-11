import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { hora12 } from '@/components/ecognia/CamposTiempo';
import { moneyCorto } from '@/kit/formato';
import { diaCorto, deIso } from './fechas';
import { PASOS, type Reserva } from './useReserva';

/** La acción principal de la reserva (Continuar o Reservar cita): la misma en «Tu cita» y en el botón fijo del celular. */
export function AccionPrincipal({ r, className }: { r: Reserva; className?: string }) {
  if (r.paso === PASOS.length - 1)
    return (
      <Button size="lg" className={className} onClick={() => void r.enviar()} disabled={r.enviando}>
        {r.enviando ? <Spinner /> : <Icono n="calendar-check" />} Reservar cita
      </Button>
    );
  if (r.paso === 0 && r.sinBoton) return null;
  return (
    <Button size="lg" className={className} onClick={r.seguir} disabled={!r.puede}>
      {r.paso === 0 ? 'Elegir día y hora' : 'Continuar'} <Icono n="arrow-right" />
    </Button>
  );
}

/**
 * res-3: barra de arriba del celular, estilo app: «Atrás» (al paso anterior), el nombre del paso y la clínica. Queda fija
 * al hacer scroll. En tablet y escritorio no se ve (la cabecera y «Tu cita» hacen ese trabajo).
 */
export function BarraMovil({ r, clinica }: { r: Reserva; clinica: string }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 -mt-4 flex items-center gap-2 border-b border-border bg-background/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:-mt-6 sm:px-6 md:hidden">
      <Button
        variant="ghost"
        size="icon"
        className={cn('size-12 flex-none', r.paso === 0 && 'invisible')}
        aria-label="Atrás"
        disabled={r.paso === 0 || r.enviando}
        onClick={r.volver}
      >
        <Icono n="arrow-left" />
      </Button>
      <div className="grid min-w-0">
        <b className="truncate">{PASOS[r.paso]}</b>
        <span className="truncate text-xs text-muted-foreground">{clinica}</span>
      </div>
    </div>
  );
}

/** Lo elegido hasta ahora, en una línea, para el botón fijo del celular. */
function mini(r: Reserva): [string, string] {
  const s = r.servicio;
  if (r.fecha && r.hora)
    return [
      `${diaCorto(r.fecha)} ${deIso(r.fecha).getDate()} · ${hora12(r.hora)}`,
      s?.duracion ? `${s.duracion} min` : '',
    ];
  return [s?.nombre ?? r.estudio.trim(), s?.precio ? moneyCorto(s.precio) : ''];
}

/**
 * res-3: botón fijo abajo en el celular, con el mini resumen de lo elegido encima. Respeta la zona segura del teléfono
 * (la barra de inicio) y no aparece si no hay acción en el paso.
 */
export function BotonFijo({ r }: { r: Reserva }) {
  const [izq, der] = mini(r);
  if (r.paso === 0 && r.sinBoton) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-zona-segura backdrop-blur-md lg:hidden">
      <div className="grid gap-2 p-4">
        {izq && (
          <p className="m-0 flex min-w-0 justify-between gap-2 text-sm text-muted-foreground">
            <span className="truncate first-letter:uppercase">{izq}</span>
            {der && <b className="flex-none text-foreground tabular-nums">{der}</b>}
          </p>
        )}
        {/* En tablet no hay barra de arriba: «Atrás» va al lado de la acción principal. */}
        <div className="flex gap-2">
          {r.paso > 0 && (
            <Button variant="ghost" size="lg" className="h-12 max-md:hidden" onClick={r.volver} disabled={r.enviando}>
              <Icono n="arrow-left" /> Atrás
            </Button>
          )}
          <AccionPrincipal r={r} className="h-12 flex-1" />
        </div>
      </div>
    </div>
  );
}
