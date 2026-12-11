import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { hora12 } from '@/components/ecognia/CamposTiempo';
import { BarraMovil, BotonFijo } from '@/components/ecognia/BarraMovil';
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

/** res-3: barra de arriba del celular con «Atrás» al paso anterior, el paso y la clínica (BarraMovil del kit). */
export function BarraMovilReserva({ r, clinica }: { r: Reserva; clinica: string }) {
  return (
    <BarraMovil
      className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 sm:px-6"
      titulo={PASOS[r.paso]}
      subtitulo={clinica}
      atras={{ onClick: r.volver, oculto: r.paso === 0, disabled: r.enviando }}
    />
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

/** res-3: botón fijo abajo en el celular con el mini resumen (BotonFijo del kit); no aparece si el paso no tiene acción. */
export function BotonFijoReserva({ r }: { r: Reserva }) {
  if (r.paso === 0 && r.sinBoton) return null;
  return (
    <BotonFijo resumen={mini(r)} atras={r.paso > 0 ? { onClick: r.volver, disabled: r.enviando } : undefined}>
      <AccionPrincipal r={r} className="h-12 flex-1" />
    </BotonFijo>
  );
}
