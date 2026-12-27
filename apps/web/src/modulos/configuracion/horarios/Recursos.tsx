import { useState } from 'react';
import type { RecursoAgenda } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, Icono, Interruptor, Rotulo, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { cn } from '@/lib/utils';
import { AYUDA } from '../clases';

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
      <div className="grid grid-cols-cfg-recurso items-end gap-4">
        <div className="flex flex-col gap-1.5"><Rotulo>Es</Rotulo><Alternar className="w-fit max-w-full" etiqueta="Sala o equipo" valor={ed.tipo} onCambiar={(v) => setEd({ ...ed, tipo: v as Edicion['tipo'] })}
          opciones={[{ valor: 'equipo', etiqueta: 'Equipo' }, { valor: 'sala', etiqueta: 'Sala' }]} /></div>
        <Campo etiqueta="Nombre" maxLength={80} placeholder={ed.tipo === 'sala' ? 'Ej.: Consultorio 2' : 'Ej.: Sonógrafo 1'}
          value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} />
        <Campo etiqueta="Nota" maxLength={300} placeholder="Opcional" value={ed.notas} onChange={(e) => setEd({ ...ed, notas: e.target.value })} />
        <div className="flex flex-wrap justify-end gap-2">
          {ed.id && <Boton onClick={() => setEd(VACIO)}>Cancelar</Boton>}
          <Boton variante="soft" icono={ed.id ? 'save' : 'plus'} ocupado={ocupado} disabled={ed.nombre.trim().length < 2} onClick={() => void guardar({ ...ed, activo: true })}>{ed.id ? 'Guardar sala o equipo' : 'Agregar sala o equipo'}</Boton>
        </div>
      </div>
      {!datos?.length ? <p className={AYUDA}><Icono n="info" /> Todavía no hay salas ni equipos. Agrega uno y elígelo en el ítem que lo usa (Finanzas › Ítems).</p> : (
        <ul className="m-0 mt-4 grid list-none gap-2 p-0">
          {datos.map((r) => (
            <li key={r.id} className={cn('flex flex-wrap items-center gap-2.5 rounded-2xl bg-primary/6 px-3 py-2', !r.activo && 'opacity-60')}>
              <span className="grid size-8 flex-none place-items-center rounded-xl bg-primary/12 text-primary dark:text-primary-claro"><Icono n={r.tipo === 'sala' ? 'door-open' : 'monitor'} /></span>
              <span className="grid min-w-0 flex-1 basis-40"><b className="wrap-anywhere">{r.nombre}</b><small className="text-xs text-muted-foreground wrap-anywhere">{r.tipo === 'sala' ? 'Sala' : 'Equipo'} · {r.items ? `${r.items} ítem${r.items === 1 ? '' : 's'} lo usa${r.items === 1 ? '' : 'n'}` : 'Ningún ítem lo usa todavía'}{r.notas ? ` · ${r.notas}` : ''}</small></span>
              <Interruptor etiqueta={r.activo ? 'Activo' : 'Inactivo'} checked={r.activo} onChange={(e) => void guardar({ ...r, activo: e.target.checked })} />
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setEd({ id: r.id, nombre: r.nombre, tipo: r.tipo, notas: r.notas })} />
            </li>))}
        </ul>)}
    </>
  );
}
