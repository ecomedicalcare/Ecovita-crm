import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { agregarAusencia, ausencias, claveAusencias, quitarAusencia } from '../api';
import { Cabeza } from '../piezas';

/**
 * ag-1c · ausencias del médico: vacaciones, congreso o licencia (días completos). En esos días la Agenda no ofrece sus
 * horarios ni acepta citas suyas (salvo sobrecupo con permiso). Si ya tenía citas, se avisa para reagendarlas.
 */
const larga = (f: string) => new Date(`${f}T00:00:00`).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function Ausencias({ m }: { m: Medico }) {
  const { datos, recargar } = useConsulta(claveAusencias(m.id), () => ausencias(m.id));
  const [f, setF] = useState({ desde: '', hasta: '', motivo: '' }), [abierto, setAbierto] = useState(false), [ocupado, setOcupado] = useState(false);
  const hoy = new Date().toISOString().slice(0, 10);
  const guardar = async () => {
    setOcupado(true);
    try { const r = await agregarAusencia(m.id, { ...f, hasta: f.hasta || f.desde }); toast(r.citas ? 'warn' : 'ok', r.mensaje, { ms: r.citas ? 10_000 : 4000 }); setF({ desde: '', hasta: '', motivo: '' }); setAbierto(false); recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async (id: number) => {
    if (!(await confirmar({ title: '¿Quitar esta ausencia?', text: 'La Agenda volverá a ofrecer sus horarios esos días.', icon: 'question', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await quitarAusencia(m.id, id)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <div className="md-aus">
      <Cabeza ico="calendar-x" titulo="Ausencias" sub="Vacaciones, congresos o licencias: esos días la Agenda no le asigna citas."
        extra={m.puedeEditar && !abierto && <Boton tamano="sm" icono="plus" onClick={() => setAbierto(true)}>Agregar ausencia</Boton>} />
      {abierto && (
        <div className="ck-card md-aus__form">
          <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input" min={hoy} value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" min={f.desde || hoy} value={f.hasta} placeholder={f.desde} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label>
          <label className="ck-field md-aus__motivo"><span className="ck-label">Motivo</span><input className="ck-input" maxLength={120} placeholder="Vacaciones, congreso…" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></label>
          <div className="md-aus__acc"><Boton onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.desde || f.motivo.trim().length < 3} onClick={() => void guardar()}>Guardar</Boton></div>
        </div>)}
      {!datos?.length ? <p className="ck-hint"><Icono n="info" /> Sin ausencias próximas.</p> : (
        <ul className="md-aus__lista">
          {datos.map((a) => (
            <li key={a.id} className={a.hasta < hoy ? 'is-pasada' : ''}>
              <span className="md-aus__ico"><Icono n="calendar-x" /></span>
              <span className="md-aus__t"><b>{a.desde === a.hasta ? larga(a.desde) : `${larga(a.desde)} – ${larga(a.hasta)}`}</b><small>{a.motivo}</small></span>
              {m.puedeEditar && <BotonIcono icono="trash-2" etiqueta="Quitar la ausencia" tono="danger" onClick={() => void quitar(a.id)} />}
            </li>))}
        </ul>)}
    </div>
  );
}
