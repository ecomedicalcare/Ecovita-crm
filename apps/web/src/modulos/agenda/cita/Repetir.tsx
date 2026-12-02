import { cn } from '@/lib/utils';
import { FORM, REPETIR } from './clases';
import { useState } from 'react';
import { Alternar, Boton, Icono, Interruptor } from '@/kit';
import { enviar } from '../api';
import { diaCorto } from '../util';
import type { FormCita } from './estado';

/**
 * ag-1d · «Repetir esta cita» (solo al crear): cada N días o semanas, N veces o hasta una fecha. Cada repetición es su
 * propia cita. «Ver fechas» muestra cuáles están libres; las ocupadas o fuera de horario no se agendan (se avisa al guardar).
 */
export interface Regla { cada: number; unidad: 'dias' | 'semanas'; veces: number | null; hasta: string | null }
type Fecha = { fecha: string; ok: boolean; motivo: string };

export function Repetir({ f, dur, recursos, regla, poner }: { f: FormCita; dur: number; recursos: string; regla: Regla | null; poner: (r: Regla | null) => void }) {
  const [fechas, setFechas] = useState<Fecha[] | null>(null), [viendo, setViendo] = useState(false);
  const r = regla ?? { cada: 1, unidad: 'semanas' as const, veces: 4, hasta: null };
  const set = (c: Partial<Regla>) => { setFechas(null); poner({ ...r, ...c }); };
  const ver = async () => {
    setViendo(true);
    try { setFechas((await enviar<{ fechas: Fecha[] }>('serie_previa', { fecha: f.fecha, hora: f.hora, medico_id: f.medico_id, duracion: dur, recursos, repetir: r })).fechas); }
    catch (e) { setFechas([]); console.warn(e); } finally { setViendo(false); }
  };
  return (
    <section className={FORM.seccion}>
      <h3><Icono n="repeat" /> Repetir</h3>
      <Interruptor etiqueta="Repetir esta cita" checked={!!regla} onChange={(e) => { setFechas(null); poner(e.target.checked ? r : null); }} />
      {regla && (
        <div className={REPETIR.fila}>
          <label className={cn('ck-field', REPETIR.cada)}><span className="ck-label">Cada</span><input className="ck-input" type="number" min={1} max={12} value={r.cada}
            onChange={(e) => set({ cada: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })} /></label>
          <div className="ck-field"><span className="ck-label">&nbsp;</span><Alternar etiqueta="Unidad" valor={r.unidad} onCambiar={(v) => set({ unidad: v as Regla['unidad'] })}
            opciones={[{ valor: 'dias', etiqueta: r.cada === 1 ? 'Día' : 'Días' }, { valor: 'semanas', etiqueta: r.cada === 1 ? 'Semana' : 'Semanas' }]} /></div>
          <div className="ck-field"><span className="ck-label">Termina</span><Alternar etiqueta="Termina" valor={r.hasta ? 'hasta' : 'veces'}
            onCambiar={(v) => set(v === 'hasta' ? { veces: null, hasta: f.fecha || '' } : { veces: 4, hasta: null })}
            opciones={[{ valor: 'veces', etiqueta: 'Tras N veces' }, { valor: 'hasta', etiqueta: 'En una fecha' }]} /></div>
          {r.hasta !== null
            ? <label className="ck-field"><span className="ck-label">Hasta</span><input className="ck-input" type="date" min={f.fecha} value={r.hasta} onChange={(e) => set({ hasta: e.target.value })} /></label>
            : <label className={cn('ck-field', REPETIR.cada)}><span className="ck-label">Veces (con esta)</span><input className="ck-input" type="number" min={2} max={52} value={r.veces ?? 4}
              onChange={(e) => set({ veces: Math.max(2, Math.min(52, Number(e.target.value) || 2)) })} /></label>}
          <div className={REPETIR.ver}><Boton tamano="sm" icono="calendar-days" ocupado={viendo} disabled={!f.fecha || !f.hora} onClick={() => void ver()}>Ver fechas</Boton></div>
        </div>)}
      {regla && fechas && (
        <div className={REPETIR.fechas} role="list" aria-label="Repeticiones">
          {!fechas.length && <span className="ck-hint">No hay repeticiones con esa regla.</span>}
          {fechas.map((x) => <span key={x.fecha} role="listitem" className={REPETIR.fecha(x.ok)} title={x.motivo}>
            <Icono n={x.ok ? 'circle-check' : 'triangle-alert'} />{diaCorto(x.fecha)}{x.ok ? '' : ` · ${x.motivo}`}</span>)}
        </div>)}
    </section>
  );
}
