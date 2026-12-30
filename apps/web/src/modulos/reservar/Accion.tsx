import { t } from './idioma';
import { Icono, Boton } from '@/kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { PASOS, type Reserva } from './useReserva';

/** res-5 (V4): lo que falta para seguir, dicho en una línea debajo del botón apagado. */
const FALTA = ['Elija un servicio para seguir.', 'Elija el día y la hora para seguir.'];
const FALTA_CORTO = ['Elija un servicio', 'Elija el día y la hora'];

/**
 * La acción principal de la reserva (Continuar o Reservar cita): la misma en «Su cita», en la hoja y en el botón fijo
 * del celular. res-5 (V4, Carlos 14-dic-2026): apagada de verdad (sin degradado) y con lo que falta; en el botón fijo
 * del celular lo que falta va en el propio botón («Elija un servicio»), porque no hay lugar para otra línea.
 */
export function AccionPrincipal({ r, className, enBoton }: { r: Reserva; className?: string; enBoton?: boolean }) {
  if (r.paso === PASOS.length - 1)
    return (
      <Boton variante="primary" tamano="lg" className={className} onClick={() => void r.enviar()} disabled={r.enviando}>
        {r.enviando ? <Spinner /> : <Icono n="calendar-check" />} {t('Reservar cita')}
      </Boton>
    );
  const falta = r.puede ? '' : t(FALTA[r.paso] ?? '');
  if (falta)
    return (
      <>
        <Boton
          tamano="lg"
          variante="soft"
          disabled
          className={cn('disabled:text-muted-foreground disabled:opacity-100', className)}
        >
          {enBoton ? t(FALTA_CORTO[r.paso] ?? '') : t('Continuar')}
        </Boton>
        {!enBoton && <p className="m-0 text-center text-sm text-muted-foreground">{falta}</p>}
      </>
    );
  return (
    <Boton variante="primary" tamano="lg" className={className} onClick={r.seguir}>
      {t('Continuar')} <Icono n="arrow-right" />
    </Boton>
  );
}
