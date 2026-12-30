import { t } from '../idioma';
import { useState } from 'react';
import type { MiCita } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { claveSemana, pedirSemana } from '../api';
import { hoyMas, sumarDias } from '../fechas';
import { GruposHoras } from '../GruposHoras';
import { Semana } from '../Semana';
import type { EstadoMiCita } from './useMiCita';

/**
 * Elegir el nuevo día y la nueva hora (lim-3b). UI-RS-008 (auditoría 29-dic-2026): la misma semana con los turnos libres
 * de cada día que al reservar, y solo las horas libres del día en «Mañana» y «Tarde».
 */
export function NuevoHorario({ cita, m }: { cita: MiCita; m: EstadoMiCita }) {
  const primero = hoyMas(cita.dias.min),
    ultimo = hoyMas(cita.dias.max);
  const [desde, setDesde] = useState(() => (m.fecha && m.fecha >= primero ? m.fecha : primero));
  const cs = claveSemana(desde, cita.item);
  const s = useConsulta(cs, pedirSemana(cs), { frescoMs: 0 });
  const libres = (m.horas.datos?.horas ?? []).filter((x) => x.libre).map((x) => x.hora);
  const atras = sumarDias(desde, -7) >= primero ? sumarDias(desde, -7) : desde > primero ? primero : null;
  const adelante = sumarDias(desde, 7) <= ultimo ? sumarDias(desde, 7) : null;
  return (
    <div className="grid gap-6">
      <Semana
        desde={desde}
        datos={s.datos}
        cargando={s.cargando}
        fecha={m.fecha}
        elegir={m.elegirFecha}
        antes={atras ? () => setDesde(atras) : null}
        despues={adelante ? () => setDesde(adelante) : null}
      />
      {s.error && <Aviso tono="peligro">{t(s.error)}</Aviso>}
      {!m.fecha && <p className="m-0 text-sm text-muted-foreground">Elija el nuevo día en la semana.</p>}
      {m.fecha && (
        <div className="grid min-w-0 gap-6">
          {m.horas.cargando && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg pointer-coarse:h-12" />
              ))}
            </div>
          )}
          {m.horas.error && <Aviso tono="peligro">{t(m.horas.error)}</Aviso>}
          {m.horas.datos && !libres.length && (
            <Aviso tono="aviso">{t(m.horas.datos.mensaje || 'No quedan horas libres ese día. Elija otro día.')}</Aviso>
          )}
          <GruposHoras horas={libres} hora={m.hora} elegir={(h) => m.elegirHora(h, true)} />
        </div>
      )}
    </div>
  );
}
