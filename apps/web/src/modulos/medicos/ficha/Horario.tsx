import { useState } from 'react';
import type { Horario as Bloque, Medico } from '@ecovita/shared';
import { DIAS_SEMANA } from '@ecovita/shared';
import { Boton, Icono, Tarjeta, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { guardarHorario, refrescar } from '../api';
import { HorarioEditor, cruces } from '../HorarioEditor';
import { Cabeza } from '../piezas';
import { Ausencias } from './Ausencias';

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
    <div className="flex flex-col gap-6">
      <Cabeza ico="clock" titulo="Horario de atención" sub={`Los días y horas en que atiende${horas ? ` · ${Math.round(horas * 10) / 10} h a la semana` : ''}. La Agenda lo usa como referencia al asignar citas.`}
        extra={m.puedeEditar && !edit && <Boton tamano="sm" variante="primary" icono="pencil" onClick={() => setEdit(m.horarios)}>Editar horario</Boton>} />
      {edit ? (
        <Tarjeta libre clase="flex flex-col gap-4 p-4">
          <HorarioEditor valor={edit} onCambiar={setEdit} />
          <div className="flex flex-wrap justify-end gap-2"><Boton onClick={() => setEdit(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar horario</Boton></div>
        </Tarjeta>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {Object.entries(DIAS_SEMANA).map(([d, n]) => {
            const b = m.horarios.filter((h) => h.dia === Number(d));
            return (
              <div key={d} className={cn('flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card p-3', b.length && 'bg-muted/60', Number(d) === hoy && 'ring-2 ring-primary/50')}>
                <b className="text-sm">{n}{Number(d) === hoy && <span className="sr-only"> (hoy)</span>}</b>
                {b.length ? b.map((x, i) => <span key={i} className="inline-flex items-center gap-1 text-sm tabular-nums [&>svg]:size-3.5 [&>svg]:text-muted-foreground"><Icono n="clock" /> {x.inicio} a {x.fin}</span>) : <small className="text-xs text-muted-foreground">No atiende</small>}
              </div>
            );
          })}
        </div>
      )}
      <Ausencias m={m} />
    </div>
  );
}
