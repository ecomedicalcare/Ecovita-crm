import { Link } from 'react-router-dom';
import type { CitaMedico, Medico, OpcionesMedicos } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, Cargando, Vacio } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { agenda, claveAgenda, enCrm } from '../api';
import { Cabeza, EstadoCita, fechaLarga, hora, hoyIso } from '../piezas';
import { HORA, RENGLON, RENGLONES, SUB } from '../clases';

/** Agenda del médico: la semana pasada y los próximos 30 días, agrupada por día (accion=agenda). */
export function Agenda({ m, op, activa }: { m: Medico; op: OpcionesMedicos; activa: boolean }) {
  const { datos: d, error } = useConsulta(claveAgenda(m.id), () => agenda(m.id), { activa });
  const hoy = hoyIso();
  const dias = new Map<string, CitaMedico[]>();
  (d ?? []).forEach((c) => dias.set(c.fecha.slice(0, 10), [...(dias.get(c.fecha.slice(0, 10)) ?? []), c]));
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="calendar-days" titulo="Agenda" sub="Citas asignadas: la semana pasada y los próximos 30 días."
        extra={op.perm.agenda && <BotonEnlace tamano="sm" icono="external-link" href={enCrm.agenda()}>Abrir la agenda</BotonEnlace>} />
      {error && !d ? <Vacio error icono="circle-x" titulo={error} />
        : !d ? <Cargando n={2} />
          : !d.length ? <Vacio icono="calendar" titulo="Sin citas en este período" detalle="Las citas que se asignen a este médico en la Agenda aparecerán aquí." />
            : [...dias].map(([k, cs]) => (
              <section key={k} className={cn('flex flex-col gap-2', k < hoy && 'opacity-70')}>
                <h3 className="m-0 flex items-center gap-2 text-sm font-semibold">{fechaLarga(k)}{k === hoy && <Insignia tono="info">Hoy</Insignia>}</h3>
                <ul className={RENGLONES}>
                  {cs.map((c) => (
                    <li key={c.id} className={RENGLON}>
                      <b className={HORA}>{hora(c.fecha)}</b>
                      <div className="flex min-w-36 flex-1 flex-col"><b>{c.pacienteId ? <Link className="text-foreground hover:underline" to={`/pacientes/${c.pacienteId}`}>{c.nombre}</Link> : c.nombre}</b><small className={SUB}>{c.estudio ?? 'Consulta'}{c.telefono ? ` · ${c.telefono}` : ''}</small></div>
                      <EstadoCita e={c.estado} />
                      {op.perm.agenda && <BotonIcono icono="external-link" etiqueta="Abrir en la agenda" href={enCrm.agenda(c.id)} />}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
    </div>
  );
}
