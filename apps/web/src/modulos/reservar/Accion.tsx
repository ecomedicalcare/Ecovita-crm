import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { PASOS, type Reserva } from './useReserva';

/** res-5 (V4): lo que falta para seguir, dicho en una línea debajo del botón apagado. */
const FALTA = ['Elija un servicio para seguir.', 'Elija el día y la hora para seguir.'];

/**
 * La acción principal de la reserva (Continuar o Reservar cita): la misma en «Su cita», en la hoja y en el botón fijo
 * del celular. res-5 (V4, Carlos 14-dic-2026): apagada de verdad (sin degradado) y con lo que falta; en el botón fijo
 * del celular lo que falta va en el propio botón («Elija un servicio»), porque no hay lugar para otra línea.
 */
export function AccionPrincipal({ r, className, enBoton }: { r: Reserva; className?: string; enBoton?: boolean }) {
  if (r.paso === PASOS.length - 1)
    return (
      <Button size="lg" className={className} onClick={() => void r.enviar()} disabled={r.enviando}>
        {r.enviando ? <Spinner /> : <Icono n="calendar-check" />} Reservar cita
      </Button>
    );
  const falta = r.puede ? '' : (FALTA[r.paso] ?? '');
  if (falta)
    return (
      <>
        <Button
          size="lg"
          variant="secondary"
          disabled
          className={cn('disabled:text-muted-foreground disabled:opacity-100', className)}
        >
          {enBoton ? falta.replace(' para seguir.', '') : 'Continuar'}
        </Button>
        {!enBoton && <p className="m-0 text-center text-sm text-muted-foreground">{falta}</p>}
      </>
    );
  return (
    <Button size="lg" className={className} onClick={r.seguir}>
      Continuar <Icono n="arrow-right" />
    </Button>
  );
}
