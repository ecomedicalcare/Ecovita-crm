import type { MiCita } from '@ecovita/shared';
import { Calendario } from '@/components/ecognia/Calendario';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Aviso } from '@/components/ecognia/Bloques';
import { hora12 } from '@/components/ecognia/CamposTiempo';
import { Skeleton } from '@/components/ui/skeleton';
import type { EstadoMiCita } from './useMiCita';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const masDias = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
};

/**
 * Elegir el nuevo día y la nueva hora (lim-3b). Se ven las horas libres y las ocupadas: una ocupada no se puede elegir y,
 * si el paciente la toca, sale el aviso para que no choque con otra cita.
 */
export function NuevoHorario({ cita, m }: { cita: MiCita; m: EstadoMiCita }) {
  const desde = masDias(cita.dias.min),
    hasta = masDias(cita.dias.max);
  const lista = m.horas.datos?.horas ?? [];
  const hayLibres = lista.some((x) => x.libre);
  return (
    <div className="grid gap-4">
      <Calendario
        valor={m.fecha ? new Date(`${m.fecha}T00:00:00`) : undefined}
        onCambiar={(d) => d && m.elegirFecha(iso(d))}
        disabled={[{ before: desde }, { after: hasta }]}
        startMonth={desde}
        endMonth={hasta}
        className="justify-self-center"
      />
      <div className="grid min-w-0 gap-2">
        <p className="m-0 text-sm font-semibold">{m.fecha ? 'Horas del día' : 'Elija el nuevo día en el calendario'}</p>
        {m.fecha && m.horas.cargando && (
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg pointer-coarse:h-12" />
            ))}
          </div>
        )}
        {m.fecha && m.horas.error && <Aviso tono="peligro">{m.horas.error}</Aviso>}
        {m.fecha && m.horas.datos && !hayLibres && (
          <Aviso tono="aviso">{m.horas.datos.mensaje || 'No quedan horas libres ese día. Elija otro día.'}</Aviso>
        )}
        {hayLibres && (
          <GrupoOpciones etiqueta="Nueva hora" columnas={4}>
            {lista.map((x) => (
              <Opcion
                key={x.hora}
                seleccionado={m.hora === x.hora}
                aria-disabled={!x.libre || undefined}
                detalle={x.libre ? undefined : 'Ocupada'}
                onClick={() => m.elegirHora(x.hora, x.libre)}
                className={
                  x.libre
                    ? 'justify-center tabular-nums'
                    : 'justify-center text-muted-foreground tabular-nums opacity-60'
                }
              >
                {hora12(x.hora)}
              </Opcion>
            ))}
          </GrupoOpciones>
        )}
      </div>
    </div>
  );
}
