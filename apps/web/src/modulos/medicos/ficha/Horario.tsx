import { useState } from 'react';
import type { Horario as Bloque, Medico } from '@ecovita/shared';
import { DIAS_SEMANA } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { guardarHorario, refrescar } from '../api';
import { HorarioEditor, cruces } from '../HorarioEditor';
import { Cabeza } from '../piezas';
import { Ausencias } from './Ausencias';
import '@/kit/estilos/modulos/medicos.css';

/** Horario de atención: la semana con los bloques de cada día y el editor (guardar_horario). */
export function Horario({ m }: { m: Medico }) {
  const [edit, setEdit] = useState<Bloque[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const hoy = ((new Date().getDay() + 6) % 7) + 1;
  const guardar = async () => {
    if (!edit) return;
    if (cruces(edit)) return toast('warn', 'Revisa el horario: hay bloques que se cruzan o terminan antes de empezar.');
    setOcupado(true);
    try {
      const r = await guardarHorario(m.id, edit);
      if (!r.success) return toast('error', r.error);
      toast('ok', r.mensaje);
      refrescar(m.id);
      setEdit(null);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const horas = m.horarios.reduce((t, h) => t + (Number(h.fin.slice(0, 2)) * 60 + Number(h.fin.slice(3)) - Number(h.inicio.slice(0, 2)) * 60 - Number(h.inicio.slice(3))) / 60, 0);
  return (
    <>
      <Cabeza ico="clock" titulo="Horario de atención" sub={`Los días y horas en que atiende${horas ? ` · ${Math.round(horas * 10) / 10} h a la semana` : ''}. La Agenda lo usa como referencia al asignar citas.`}
        extra={m.puedeEditar && !edit && <Boton tamano="sm" variante="primary" icono="pencil" onClick={() => setEdit(m.horarios)}>Editar horario</Boton>} />
      {edit ? (
        <div className="ck-card md-hcard">
          <HorarioEditor valor={edit} onCambiar={setEdit} />
          <div className="md-hform__foot"><Boton onClick={() => setEdit(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar horario</Boton></div>
        </div>
      ) : (
        <div className="md-week">
          {Object.entries(DIAS_SEMANA).map(([d, n]) => {
            const b = m.horarios.filter((h) => h.dia === Number(d));
            return (
              <div key={d} className={`md-day${b.length ? ' is-on' : ''}${Number(d) === hoy ? ' is-hoy' : ''}`}>
                <b>{n}</b>
                {b.length ? b.map((x, i) => <span key={i}><Icono n="clock" /> {x.inicio} – {x.fin}</span>) : <small>No atiende</small>}
              </div>
            );
          })}
        </div>
      )}
      <Ausencias m={m} />
    </>
  );
}
