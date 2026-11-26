import { Link } from 'react-router-dom';
import type { CitaMedico, Medico, OpcionesMedicos } from '@ecovita/shared';
import { BotonEnlace, Icono, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { agenda, claveAgenda, enCrm } from '../api';
import { Cabeza, EstadoCita, fechaLarga, hora, hoyIso } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

/** Agenda del médico: la semana pasada y los próximos 30 días, agrupada por día (accion=agenda). */
export function Agenda({ m, op, activa }: { m: Medico; op: OpcionesMedicos; activa: boolean }) {
  const { datos: d, error } = useConsulta(claveAgenda(m.id), () => agenda(m.id), { activa });
  const hoy = hoyIso();
  const dias = new Map<string, CitaMedico[]>();
  (d ?? []).forEach((c) => dias.set(c.fecha.slice(0, 10), [...(dias.get(c.fecha.slice(0, 10)) ?? []), c]));
  return (
    <>
      <Cabeza ico="calendar-days" titulo="Agenda" sub="Citas asignadas: la semana pasada y los próximos 30 días."
        extra={op.perm.agenda && <BotonEnlace tamano="sm" icono="external-link" href={enCrm.agenda()} target="_blank" rel="noopener">Abrir la agenda</BotonEnlace>} />
      {error && !d ? <Vacio error icono="circle-x" titulo={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !d.length ? <Vacio icono="calendar" titulo="Sin citas en este período" detalle="Las citas que se asignen a este médico en la Agenda aparecerán aquí." />
            : [...dias].map(([k, cs]) => (
              <section key={k} className={`md-agday${k === hoy ? ' is-hoy' : ''}${k < hoy ? ' is-pasado' : ''}`}>
                <h4>{fechaLarga(k)}{k === hoy && <span className="ck-tag ck-tag--info">Hoy</span>}</h4>
                <ul className="md-citas">
                  {cs.map((c) => (
                    <li key={c.id} className="md-cita">
                      <b className="md-cita__h">{hora(c.fecha)}</b>
                      <div className="md-cita__t"><b>{c.pacienteId ? <Link to={`/pacientes/${c.pacienteId}`}>{c.nombre}</Link> : c.nombre}</b><small>{c.estudio ?? 'Consulta'}{c.telefono ? ` · ${c.telefono}` : ''}</small></div>
                      <EstadoCita e={c.estado} />
                      {op.perm.agenda && <a className="ck-iconbtn" href={enCrm.agenda(c.id)} target="_blank" rel="noopener" aria-label="Abrir en la agenda" title="Abrir en la agenda"><Icono n="external-link" /></a>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
    </>
  );
}
