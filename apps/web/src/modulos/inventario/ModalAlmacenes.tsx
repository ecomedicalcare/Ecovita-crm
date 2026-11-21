import { useState } from 'react';
import type { OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ALM, almacenes, enviar } from './api';
import { cant, err, rd } from './util';

/** Almacenes (M4): el central y uno por área. Se agregan, renombran, se les asigna el área y se desactivan (si están vacíos). */
export function ModalAlmacenes({ abierto, op, onCerrar }: { abierto: boolean; op: OpcionesInv; onCerrar: () => void }) {
  const { datos, recargar } = useConsulta(abierto ? CLAVE_ALM : '', almacenes, { activa: abierto });
  const [ed, setEd] = useState<{ id: number; nombre: string; area: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const guardar = async (x: { id: number; nombre: string; area: string; activo?: boolean }) => {
    setOcupado(true);
    try { toast('ok', (await enviar('guardar_almacen', x)).msg); setEd(null); await recargar(); } catch (e) { toast('error', err(e)); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono="warehouse" titulo="Almacenes" subtitulo="Dónde se guardan las existencias. Las salidas a un área pueden transferirse primero a su almacén."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>{op.perm.editar && <Boton variante="primary" icono="plus" onClick={() => setEd({ id: 0, nombre: '', area: '' })}>Nuevo almacén</Boton>}</>}>
      <div className="iv-form">
        {ed && <form className="ck-grid ck-grid--3 iv-alm-ed" onSubmit={(e) => { e.preventDefault(); void guardar(ed); }}>
          <label className="ck-field"><span className="ck-label">Nombre <span className="req">*</span></span><input className="ck-input" value={ed.nombre} maxLength={80} autoFocus onChange={(e) => setEd({ ...ed, nombre: e.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Área que atiende</span><select className="ck-select" value={ed.area} onChange={(e) => setEd({ ...ed, area: e.target.value })}>
            <option value="">—</option>{op.areas.map((a) => <option key={a}>{a}</option>)}</select></label>
          <div className="ck-field iv-conteo-btns"><span className="ck-label">&nbsp;</span><span className="iv-pie__r"><Boton variante="ghost" onClick={() => setEd(null)}>Cancelar</Boton><Boton variante="primary" type="submit" icono="save" ocupado={ocupado}>Guardar</Boton></span></div>
        </form>}
        {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <div className="iv-lotes iv-alms" role="table" aria-label="Almacenes">
          <div className="iv-lotes__f is-cab" role="row"><span>Almacén</span><span>Área</span><span>Artículos</span><span>Valor</span><span /></div>
          {datos.map((a) => (
            <div key={a.id} className={`iv-lotes__f${a.activo ? '' : ' is-off'}`} role="row">
              <span><b>{a.nombre}</b>{a.tipo === 'central' && <span className="ck-tag ck-tag--info"><Icono n="star" /> Central</span>}{!a.activo && <span className="ck-tag">Desactivado</span>}</span>
              <span>{a.area || <em className="ck-muted">—</em>}</span><span>{cant(a.articulos)}</span><span>{rd(a.valor)}</span>
              <span>{op.perm.editar && <><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setEd({ id: a.id, nombre: a.nombre, area: a.area })} />
                {a.tipo !== 'central' && <BotonIcono icono={a.activo ? 'eye-off' : 'rotate-ccw'} etiqueta={a.activo ? 'Desactivar' : 'Reactivar'} onClick={() => void guardar({ id: a.id, nombre: a.nombre, area: a.area, activo: !a.activo })} />}</>}</span>
            </div>))}
        </div>}
      </div>
    </Modal>
  );
}
