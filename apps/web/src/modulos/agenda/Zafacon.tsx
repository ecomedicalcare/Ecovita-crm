import { useEffect, useRef, useState } from 'react';
import { Boton, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { api } from '@/lib/api';
import { enviar } from './api';
import { diaCorto, h12 } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * El zafacón de la Agenda (#agTrashDropzone del CRM): mientras arrastras una cita aparece grande abajo a la derecha y la
 * tapa se abre al pasar encima; al soltarla ahí, la cita cae dentro y va a la papelera. Además (mejora): siempre está a
 * mano en pequeño y, al tocarlo, muestra las citas borradas hoy para sacarlas de ahí sin ir al módulo Papelera.
 */
interface Borrada { id: number; nombre: string; estudio: string | null; fecha: string; borrada: string; motivo: string | null; por: string | null }
const CLAVE = '/api/agenda/papelera_hoy';

export function Zafacon() {
  const [ab, setAb] = useState(false);
  const [ocupado, setOcupado] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const { datos } = useConsulta(CLAVE, () => api<{ rows: Borrada[] }>(CLAVE), { cadaMs: 60_000 });
  const n = datos?.rows.length ?? 0;
  useEffect(() => {
    if (!ab) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAb(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAb(false); };
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [ab]);
  const sacar = async (b: Borrada) => {
    setOcupado(b.id);
    try { toast('ok', (await enviar('restaurar', { id: b.id })).msg); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo restaurar.'); } finally { setOcupado(0); }
  };
  return (
    <div className="ag-zafa-caja" ref={caja}>
      {ab && (
        <div className="ag-zafa-pop ck-card" role="dialog" aria-label="Citas borradas hoy">
          <header><b>Borradas hoy</b><small>Sácalas del zafacón con un toque</small></header>
          {!n ? <Vacio icono="trash-2" titulo="El zafacón está vacío" detalle="Arrastra una cita hasta aquí para mandarla a la papelera." /> : (
            <ul>
              {datos!.rows.map((b) => (
                <li key={b.id}>
                  <p><b>{b.nombre}</b><small>{diaCorto(b.fecha.slice(0, 10))} · {h12(b.fecha.slice(11, 16))}{b.estudio ? ` · ${b.estudio}` : ''}</small>
                    <small className="ag-zafa-pop__por">Borrada {h12(b.borrada.slice(11, 16))}{b.por ? ` por ${b.por}` : ''}{b.motivo ? ` · ${b.motivo}` : ''}</small></p>
                  <Boton variante="soft" tamano="sm" icono="rotate-ccw" disabled={ocupado === b.id} onClick={() => void sacar(b)}>Sacar</Boton>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button type="button" className={`ag-zafa${ab ? ' is-abierto' : ''}`} aria-expanded={ab} onClick={() => setAb(!ab)}
        aria-label={`Zafacón: ${n} cita${n === 1 ? '' : 's'} borrada${n === 1 ? '' : 's'} hoy`} title="Suelta aquí una cita para eliminarla · toca para ver las borradas hoy">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className="ag-zafa__cuerpo" d="M6 8h12l-1 12.5c-.05.85-.75 1.5-1.6 1.5H8.6c-.85 0-1.55-.65-1.6-1.5L6 8Z" />
          <rect x="9" y="11" width="1.6" height="7" rx=".8" className="ag-zafa__raya" /><rect x="13.4" y="11" width="1.6" height="7" rx=".8" className="ag-zafa__raya" />
          <g className="ag-zafa__tapa"><rect x="4" y="6" width="16" height="2" rx="1" /><path d="M9.5 6 10 4h4l.5 2" /></g>
        </svg>
        {n > 0 && <span className="ag-zafa__n">{n}</span>}
      </button>
    </div>
  );
}
