import { useState } from 'react';
import type { RecursoAgenda } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Interruptor, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';

/**
 * ag-1c parte 2 · salas y equipos (sonógrafo, rayos X, consultorio 2…). Cada ítem de Finanzas › Ítems elige el que usa;
 * la Agenda no deja dos citas a la vez en el mismo, aunque sean de médicos distintos. Se guarda al momento (no espera a
 * «Guardar configuración»); apagado, ya no se elige en los ítems nuevos y deja de chocar en las citas nuevas.
 */
type Edicion = { id?: number; nombre: string; tipo: 'sala' | 'equipo'; notas: string };
const VACIO: Edicion = { nombre: '', tipo: 'equipo', notas: '' };

export function Recursos() {
  const { datos, recargar } = useConsulta(api.CLAVE_RECURSOS, api.recursos);
  const [ed, setEd] = useState<Edicion>(VACIO), [ocupado, setOcupado] = useState(false);
  const guardar = async (r: Partial<RecursoAgenda>) => {
    setOcupado(true);
    try { toast('ok', (await api.guardarRecurso(r)).mensaje); setEd(VACIO); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <>
      <div className="cfg-rec-nuevo">
        <div className="ck-field"><span className="ck-lbl">Es</span><Alternar etiqueta="Sala o equipo" valor={ed.tipo} onCambiar={(v) => setEd({ ...ed, tipo: v as Edicion['tipo'] })}
          opciones={[{ valor: 'equipo', etiqueta: 'Equipo' }, { valor: 'sala', etiqueta: 'Sala' }]} /></div>
        <label className="ck-field"><span className="ck-lbl">Nombre</span><input className="ck-input" maxLength={80} placeholder={ed.tipo === 'sala' ? 'Ej: Consultorio 2' : 'Ej: Sonógrafo 1'}
          value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Nota</span><input className="ck-input" maxLength={300} placeholder="Opcional" value={ed.notas} onChange={(e) => setEd({ ...ed, notas: e.target.value })} /></label>
        <div className="cfg-rec-acc">
          {ed.id && <Boton onClick={() => setEd(VACIO)}>Cancelar</Boton>}
          <Boton variante="primary" icono={ed.id ? 'save' : 'plus'} ocupado={ocupado} disabled={ed.nombre.trim().length < 2} onClick={() => void guardar({ ...ed, activo: true })}>{ed.id ? 'Guardar' : 'Agregar'}</Boton>
        </div>
      </div>
      {!datos?.length ? <p className="cfg-hint"><Icono n="info" /> Todavía no hay salas ni equipos. Agrega uno y elígelo en el ítem que lo usa (Finanzas › Ítems).</p> : (
        <ul className="cfg-rec-lista">
          {datos.map((r) => (
            <li key={r.id} className={r.activo ? '' : 'is-off'}>
              <span className="cfg-rec-ico"><Icono n={r.tipo === 'sala' ? 'door-open' : 'monitor'} /></span>
              <span className="cfg-rec-t"><b>{r.nombre}</b><small>{r.tipo === 'sala' ? 'Sala' : 'Equipo'} · {r.items ? `${r.items} ítem${r.items === 1 ? '' : 's'} lo usa${r.items === 1 ? '' : 'n'}` : 'Ningún ítem lo usa todavía'}{r.notas ? ` · ${r.notas}` : ''}</small></span>
              <Interruptor etiqueta={r.activo ? 'Activo' : 'Inactivo'} checked={r.activo} onChange={(e) => void guardar({ ...r, activo: e.target.checked })} />
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setEd({ id: r.id, nombre: r.nombre, tipo: r.tipo, notas: r.notas })} />
            </li>))}
        </ul>)}
    </>
  );
}
