import type { ConfigReserva } from '@ecovita/shared';
import { MENSAJES_RESERVA } from '@ecovita/shared';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Campo } from '@/components/ecognia/Campos';
import { moneyCorto } from '@/kit/formato';
import type { Reserva } from './useReserva';

/** Paso 1: el servicio de la lista de la clínica; si la clínica no publicó servicios, se escribe el estudio. */
export function PasoServicio({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  if (!cfg.servicios.length)
    return (
      <Campo etiqueta="¿Qué estudio o consulta necesitas?" obligatorio value={r.estudio} maxLength={100}
        onChange={(e) => r.setEstudio(e.target.value)} error={r.errores.estudio} ayuda={MENSAJES_RESERVA.estudio} placeholder="Ej.: Sonografía abdominal" />
    );
  return (
    <GrupoOpciones etiqueta="Servicio" columnas={2} className="max-sm:grid-cols-1">
      {cfg.servicios.map((s) => (
        <Opcion key={s.id} seleccionado={r.item === s.id} icono="stethoscope" onClick={() => r.setItem(s.id)}
          detalle={[s.duracion ? `${s.duracion} min` : '', s.precio ? moneyCorto(s.precio) : ''].filter(Boolean).join(' · ') || undefined}>
          {s.nombre}
        </Opcion>
      ))}
    </GrupoOpciones>
  );
}
