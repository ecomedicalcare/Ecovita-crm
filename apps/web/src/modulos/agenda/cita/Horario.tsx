import { useEffect, useRef, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { useScrollSutil } from '@/kit/useScrollSutil';
import { disponibilidad, primerHueco, type Slot } from '../api';
import { diaCorto, h12 } from '../util';
import type { FormCita, Poner } from './estado';

/**
 * «Cuándo» de la cita: fecha, hora y médico, los horarios libres del día y «Primer hueco libre». ag-1c (paridad con el PHP):
 * junto a la hora sale su motivo («Horario disponible», «ocupado», «fuera de horario», feriado o ausencia del médico) y el
 * primer hueco ofrece dos opciones más (otra del mismo día y la de otro día).
 */
type Opcion = { fecha: string; hora: string };
/** ag-1c: las salas o equipos de los estudios elegidos (los pone el ítem), como «1,4». */
export const recursosDe = (f: FormCita, op: OpcionesAgenda) =>
  [...new Set(f.estudios.map((e) => op.estudios.find((o) => o.id === e.item_id)?.recurso_id).filter((x): x is number => !!x))].sort().join(',');

function motivo(f: FormCita, slots: Slot[] | null, msg: string): { tono: 'ok' | 'warn'; txt: string } | null {
  if (!f.fecha || !slots) return null;
  if (!slots.length) return msg ? { tono: 'warn', txt: msg } : null;
  if (!f.hora) return null;
  const s = slots.find((x) => x.hora === f.hora);
  if (s?.disponible) return { tono: 'ok', txt: 'Horario disponible' };
  if (s) return { tono: 'warn', txt: 'Ese horario ya está ocupado (el médico, la sala o el equipo)' };
  return { tono: 'warn', txt: f.medico_id ? 'Fuera del horario de atención o del médico' : 'Fuera del horario de atención' };
}

export function Horario({ f, poner, op, dur, excluir }: { f: FormCita; poner: Poner; op: OpcionesAgenda; dur: number; excluir: number }) {
  const [slots, setSlots] = useState<Slot[] | null>(null), [msg, setMsg] = useState(''), [buscando, setBuscando] = useState(false);
  const [otras, setOtras] = useState<Opcion[]>([]);
  const recs = recursosDe(f, op);
  useEffect(() => {
    if (!f.fecha) return setSlots(null);
    let vivo = true;
    void disponibilidad(f.fecha, dur, f.medico_id ?? 0, excluir, recs).then((r) => { if (vivo) { setSlots(r.slots); setMsg(r.mensaje); } }).catch(() => vivo && setSlots(null));
    return () => { vivo = false; };
  }, [f.fecha, f.medico_id, dur, excluir, recs]);
  useEffect(() => setOtras([]), [f.medico_id, dur, recs]); // otro médico u otra duración: las opciones viejas ya no sirven
  const ir = (o: Opcion) => { poner('fecha', o.fecha); poner('hora', o.hora); };
  const primero = async () => {
    setBuscando(true);
    try {
      const r = await primerHueco(f.fecha || op.hoy, dur, f.medico_id ?? 0, excluir, recs);
      if (r.encontrado && r.primero) { ir(r.primero); setOtras(r.opciones ?? []); } else { setOtras([]); setMsg(r.mensaje ?? 'Sin horarios libres.'); }
    } finally { setBuscando(false); }
  };
  const m = motivo(f, slots, msg);
  return (
    <section className="ag-form__sec">
      <h3><Icono n="calendar-clock" /> Cuándo <small>{dur} min</small></h3>
      <div className="ck-grid ck-grid--3 ag-form__grid">
        <label className="ck-field"><span className="ck-label">Fecha <span className="req">*</span></span><input type="date" className="ck-input" value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-label">Hora <span className="req">*</span></span><input type="time" className="ck-input" step={300} value={f.hora} onChange={(e) => poner('hora', e.target.value)} />
          {m && <small className={`ag-doc ag-doc--${m.tono === 'ok' ? 'ok' : 'aviso'}`} role="status"><Icono n={m.tono === 'ok' ? 'circle-check' : 'triangle-alert'} />{m.txt}</small>}</label>
        <label className="ck-field"><span className="ck-label">Médico</span>
          <select className="ck-select" value={f.medico_id ?? ''} onChange={(e) => poner('medico_id', Number(e.target.value) || null)}>
            <option value="">Sin asignar</option>{op.medicos.map((x) => <option key={x.id} value={x.id}>{x.titulo} {x.nombre} {x.apellido}{x.especialidad ? ` · ${x.especialidad}` : ''}</option>)}
          </select></label>
      </div>
      <div className="ag-slots">
        <Boton variante="soft" tamano="sm" icono="sparkles" ocupado={buscando} onClick={() => void primero()}>Primer hueco libre</Boton>
        {f.fecha && slots && slots.length > 0 && <span className="ck-hint">{diaCorto(f.fecha)} · {slots.filter((s) => s.disponible).length} horarios libres</span>}
      </div>
      {otras.length > 0 && (
        <div className="ag-otras" role="group" aria-label="Otras opciones">
          <span className="ck-hint">Otras opciones:</span>
          {otras.map((o) => <button key={`${o.fecha}${o.hora}`} type="button" className={`ag-slot${f.fecha === o.fecha && f.hora === o.hora ? ' is-on' : ''}`} onClick={() => ir(o)}>{diaCorto(o.fecha)} · {h12(o.hora)}</button>)}
        </div>)}
      {slots && slots.length > 0 && <ListaSlots slots={slots} hora={f.hora} poner={(h) => poner('hora', h)} />}
    </section>
  );
}

/** Los horarios del día: sin barra nativa, con los bordes que se desvanecen y la rayita fina del kit; el elegido queda a la vista. */
function ListaSlots({ slots, hora, poner }: { slots: Slot[]; hora: string; poner: (h: string) => void }) {
  const caja = useRef<HTMLDivElement>(null), lista = useRef<HTMLDivElement>(null);
  useScrollSutil(lista, caja, [slots.length]);
  useEffect(() => { lista.current?.querySelector<HTMLElement>('.ag-slot.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [hora, slots.length]);
  return (
    <div className="ag-slots__caja" ref={caja}>
      <div className="ag-slots__lista" ref={lista} role="listbox" aria-label="Horarios del día">
        {slots.map((s) => (
          <button key={s.hora} type="button" role="option" aria-selected={hora === s.hora} disabled={!s.disponible}
            className={`ag-slot${hora === s.hora ? ' is-on' : ''}`} onClick={() => poner(s.hora)}>{h12(s.hora)}</button>
        ))}
      </div>
    </div>
  );
}
