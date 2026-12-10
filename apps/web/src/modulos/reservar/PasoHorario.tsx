import type { ConfigReserva } from '@ecovita/shared';
import { Calendario } from '@/components/ecognia/Calendario';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Aviso } from '@/components/ecognia/Bloques';
import { hora12 } from '@/components/ecognia/CamposTiempo';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { claveHoras, pedirHoras } from './api';
import type { Reserva } from './useReserva';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const masDias = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };

/** Paso 2: el día (dentro de los días que permite la clínica) y una hora libre de ese día. */
export function PasoHorario({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const clave = claveHoras(r.fecha, r.item);
  const h = useConsulta(clave, pedirHoras(clave), { activa: !!r.fecha, frescoMs: 0 });
  const desde = masDias(cfg.dias.min), hasta = masDias(cfg.dias.max);
  const libres = h.datos?.horas.filter((x) => x.libre) ?? [];
  return (
    <div className="grid gap-4">
      <Calendario
        valor={r.fecha ? new Date(`${r.fecha}T00:00:00`) : undefined}
        onCambiar={(d) => d && r.elegirFecha(iso(d))}
        disabled={[{ before: desde }, { after: hasta }]}
        startMonth={desde}
        endMonth={hasta}
        className="justify-self-center"
      />
      <div className="grid min-w-0 gap-2">
        <p className="m-0 text-sm font-semibold">{r.fecha ? 'Horas libres' : 'Elige un día en el calendario'}</p>
        {r.fecha && h.cargando && <div className="grid grid-cols-3 gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>}
        {r.fecha && h.error && <Aviso tono="peligro">{h.error}</Aviso>}
        {r.fecha && h.datos && !libres.length && <Aviso tono="aviso">{h.datos.mensaje || 'No quedan horas libres ese día. Elige otro día.'}</Aviso>}
        {libres.length > 0 && (
          <GrupoOpciones etiqueta="Hora" columnas={4}>
            {libres.map((x) => (
              <Opcion key={x.hora} seleccionado={r.hora === x.hora} onClick={() => r.setHora(x.hora)} className="justify-center tabular-nums">
                {hora12(x.hora)}
              </Opcion>
            ))}
          </GrupoOpciones>
        )}
      </div>
    </div>
  );
}
