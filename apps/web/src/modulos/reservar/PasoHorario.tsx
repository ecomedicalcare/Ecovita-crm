import { t, hora } from './idioma';
import { Boton } from '@/kit';
import { useEffect, useRef, useState } from 'react';
import type { ConfigReserva } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { claveHoras, claveSemana, pedirHoras, pedirSemana } from './api';
import { diaLargo, hoyMas, sumarDias } from './fechas';
import { Semana } from './Semana';
import { GruposHoras } from './GruposHoras';
import { EsperaPublica } from './EsperaPublica';
import { MasEstudios } from './MasEstudios';
import type { Reserva } from './useReserva';

/**
 * Paso 2 (res-2; res-7 abre con el primer día con turnos): la semana con los turnos libres de cada día, «El primer hueco libre es…» y las horas del día elegido en
 * «Mañana» y «Tarde». Solo se ven las horas donde cabe la duración del servicio.
 */
export function PasoHorario({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const primero = hoyMas(cfg.dias.min),
    ultimo = hoyMas(cfg.dias.max);
  const [desde, setDesde] = useState(() => (r.fecha && r.fecha >= primero ? r.fecha : primero));
  const cs = claveSemana(desde, r.item, r.extras);
  const s = useConsulta(cs, pedirSemana(cs), { frescoMs: 0 });
  const ch = claveHoras(r.fecha, r.item, r.extras);
  const h = useConsulta(ch, pedirHoras(ch), { activa: !!r.fecha, frescoMs: 0 });
  const libres = h.datos?.horas.filter((x) => x.libre) ?? [];
  const hueco = s.datos?.dias.find((d) => d.primera);
  const atras = sumarDias(desde, -7) >= primero ? sumarDias(desde, -7) : desde > primero ? primero : null;
  const adelante = sumarDias(desde, 7) <= ultimo ? sumarDias(desde, 7) : null;
  // res-7 (R8): el paso abre con el primer día que tiene turnos ya elegido y sus horas a la vista
  useEffect(() => {
    if (!r.fecha && hueco) r.elegirFecha(hueco.fecha);
  }, [hueco?.fecha]); // eslint-disable-line react-hooks/exhaustive-deps
  // BTN-4: al tocar «Elegirlo» el aviso desaparece; cuando llegan las horas, el foco pasa a la hora elegida
  const enfocar = useRef(false);
  const horas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!enfocar.current || !h.datos) return;
    enfocar.current = false;
    horas.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [h.datos, r.hora]); // BTN-2 (res-7): si el día ya estaba elegido, las horas no cambian; la hora sí
  return (
    <div className="grid gap-6">
      <MasEstudios cfg={cfg} r={r} />
      <Semana
        desde={desde}
        datos={s.datos}
        cargando={s.cargando}
        fecha={r.fecha}
        elegir={(f) => r.elegirFecha(f)}
        antes={atras ? () => setDesde(atras) : null}
        despues={adelante ? () => setDesde(adelante) : null}
      />
      {s.error && (
        <Aviso
          tono="peligro"
          accion={
            <Boton variante="soft" className="pointer-coarse:h-12" onClick={() => void s.recargar()}>
              {t('Reintentar')}
            </Boton>
          }
        >
          {t(s.error)}
        </Aviso>
      )}
      {hueco?.primera && !(r.fecha === hueco.fecha && r.hora === hueco.primera) && (
        <Aviso
          tono="info"
          icono="zap"
          accion={
            <Boton
              variante="soft"
              className="pointer-coarse:h-12"
              onClick={() => {
                enfocar.current = true;
                r.elegirFecha(hueco.fecha, hueco.primera!);
              }}
            >
              {t('Elegirlo')}
            </Boton>
          }
        >
          {t('El primer turno libre es el {dia} a las {hora}', { dia: diaLargo(hueco.fecha), hora: hora(hueco.primera) })}
        </Aviso>
      )}
      {s.datos && !hueco && <Aviso tono="aviso">{t('No quedan turnos libres esta semana. Mire la siguiente.')}</Aviso>}
      {r.fecha && (
        <div ref={horas} className="grid gap-6">
          {h.cargando && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg pointer-coarse:h-12" />
              ))}
            </div>
          )}
          {h.error && <Aviso tono="peligro">{t(h.error)}</Aviso>}
          {h.datos && !libres.length && (
            <Aviso tono="aviso">{t(h.datos.mensaje || 'No quedan turnos libres ese día. Elija otro día.')}</Aviso>
          )}
          <GruposHoras horas={libres.map((x) => x.hora)} hora={r.hora} elegir={r.setHora} />
        </div>
      )}
      {s.datos && <EsperaPublica cfg={cfg} item={r.item} />}
    </div>
  );
}
