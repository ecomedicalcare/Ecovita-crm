import { MAS } from './clases';
import { METODOS_COBRO } from '@ecovita/shared';
import { useEffect, useState } from 'react';
import type { FormatoCierre } from './recibo';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, Interruptor, toast } from '@/kit';
import { enviar, type AutoCierre, type FiltroCierre } from '../api';
import { esCaja, ponerCaja } from './auto';
import '@/kit/estilos/modulos/agenda.css';

/** «Filtros y formato» y «Cierre automático» del recibo de cierre (agenda-cierre.js), plegables como en el CRM. */
export interface Formato { montos: boolean; detalle: boolean; formato: FormatoCierre; elegir: boolean }
interface Props { f: FiltroCierre; poner: (c: Partial<FiltroCierre>) => void; fmt: Formato; setFmt: (c: Partial<Formato>) => void; op: OpcionesAgenda }

export function Filtros({ f, poner, fmt, setFmt, op }: Props) {
  return (
    <details className={MAS.raiz} open>
      <summary className={MAS.titulo}><Icono n="filter" /> Filtros y formato</summary>
      <div className={MAS.campos}>
        <label className="ck-label">Método de pago
          <select className="ck-select" value={f.metodo} onChange={(e) => poner({ metodo: Number(e.target.value) })}>
            <option value={0}>Todos</option>{METODOS_COBRO.map(([k, n], i) => <option key={k} value={i + 1}>{n}</option>)}
          </select></label>
        <label className="ck-label">Médico
          <select className="ck-select" value={f.medico} onChange={(e) => poner({ medico: Number(e.target.value) })}>
            <option value={0}>Todos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}</option>)}
          </select></label>
        <Interruptor etiqueta="Monto de cada paciente" checked={fmt.montos} onChange={(e) => setFmt({ montos: e.target.checked })} />
        <Interruptor etiqueta={f.nombres ? 'Lista de pacientes' : f.p === 'anio' ? 'Desglose por mes' : 'Desglose por día'} checked={fmt.detalle}
          disabled={!f.nombres && f.p === 'dia'} onChange={(e) => setFmt({ detalle: e.target.checked })} />
        <Interruptor etiqueta="Nombres de pacientes" checked={f.nombres} onChange={(e) => poner({ nombres: e.target.checked })} />
        {!f.nombres && <p className="ck-hint"><Icono n="eye-off" /> Sin nombres: el recibo dice cuántos pacientes pagaron con cada método y banco.</p>}
        <Interruptor etiqueta="Elegir pacientes" checked={fmt.elegir} onChange={(e) => setFmt({ elegir: e.target.checked })} />
        {/* El selector de formato del CRM (.ag-cz__fmt): pastillas dentro de su caja, nunca se sale */}
        <div className={MAS.formato} role="radiogroup" aria-label="Formato de impresión">
          {([['ticket', 'Ticket', 'receipt'], ['media', 'Media carta', 'file'], ['carta', 'Carta', 'file-text']] as const).map(([v, l, ico]) => (
            <button key={v} type="button" role="radio" aria-checked={fmt.formato === v} onClick={() => setFmt({ formato: v as FormatoCierre })}><Icono n={ico} /> {l}</button>))}
        </div>
      </div>
    </details>
  );
}

export function Automatico({ auto }: { auto: AutoCierre }) {
  const [a, setA] = useState(auto);
  const [caja, setCaja] = useState(esCaja);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setA(auto), [auto]);
  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await enviar<{ ok: true; msg: string; auto: AutoCierre }>('cierre_auto', { activo: a.activo, hora: a.hora, montos: a.montos });
      if (r.auto.activo && !caja) { ponerCaja(true); setCaja(true); }
      toast('ok', r.msg);
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  return (
    <details className={MAS.raiz}>
      <summary className={MAS.titulo}><Icono n="alarm-clock" /> Cierre automático <span className={MAS.estado(!!auto.activo && caja)}>
        {auto.activo ? (caja ? `· ${auto.hora} en este equipo` : `· ${auto.hora} (este equipo no imprime)`) : '· apagado'}</span></summary>
      <p className="ck-hint">A la hora indicada se imprime solo el cierre del día, una vez, en los equipos marcados como caja (con la Agenda abierta).</p>
      <div className={MAS.campos}>
        <Interruptor etiqueta="Activo" checked={a.activo} disabled={!a.configurar} onChange={(e) => setA({ ...a, activo: e.target.checked })} />
        <label className="ck-label">Hora<input type="time" step={300} className="ck-input" value={a.hora} disabled={!a.configurar} onChange={(e) => setA({ ...a, hora: e.target.value })} /></label>
        <Interruptor etiqueta="Con monto por paciente" checked={a.montos} disabled={!a.configurar} onChange={(e) => setA({ ...a, montos: e.target.checked })} />
        <Interruptor etiqueta="Este equipo es la caja" checked={caja} onChange={(e) => { ponerCaja(e.target.checked); setCaja(e.target.checked); }} />
      </div>
      {a.configurar ? <Boton tamano="sm" icono="check" disabled={ocupado} onClick={() => void guardar()}>Guardar</Boton>
        : <p className="ck-hint">Para cambiar la hora hace falta el permiso «Configurar el sistema».</p>}
    </details>
  );
}
