import { useState } from 'react';
import type { OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Cargando, Modal, Seleccion, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ACCIONES, FORM, REJILLA_3, RENGLON, RENGLON_CAB, SUB } from './clases';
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
      <div className={FORM}>
        {ed && <form className={cn(REJILLA_3, 'items-end rounded-lg bg-muted p-4')} onSubmit={(e) => { e.preventDefault(); void guardar(ed); }}>
          <Campo etiqueta="Nombre" obligatorio value={ed.nombre} maxLength={80} autoFocus onChange={(e) => setEd({ ...ed, nombre: e.target.value })} />
          <Seleccion etiqueta="Área que atiende" valor={ed.area} onCambiar={(v) => setEd({ ...ed, area: v })} opciones={[{ valor: '', etiqueta: 'Ninguna' }, ...op.areas.map((a) => ({ valor: a, etiqueta: a }))]} />
          <span className={ACCIONES}><Boton variante="ghost" onClick={() => setEd(null)}>Cancelar</Boton><Boton variante="primary" type="submit" icono="save" ocupado={ocupado}>Guardar</Boton></span>
        </form>}
        {!datos ? <Cargando n={2} /> : <div className="flex flex-col gap-1" role="table" aria-label="Almacenes">
          <div className={cn(RENGLON, RENGLON_CAB, 'grid-cols-iv-almacenes max-sm:hidden')} role="row"><span role="columnheader">Almacén</span><span role="columnheader">Área</span><span role="columnheader">Artículos</span><span role="columnheader">Valor</span><span role="columnheader">Acciones</span></div>
          {datos.map((a) => (
            <div key={a.id} className={cn(RENGLON, 'grid-cols-2 bg-muted sm:grid-cols-iv-almacenes', !a.activo && 'opacity-60')} role="row">
              <span role="cell" className="col-span-full flex min-w-0 flex-wrap items-center gap-1 sm:col-span-1"><b>{a.nombre}</b>{a.tipo === 'central' && <Insignia tono="info" icono="star">Central</Insignia>}{!a.activo && <Insignia>Desactivado</Insignia>}</span>
              <span role="cell">{a.area || <span className={SUB}>—</span>}</span><span role="cell" className="tabular-nums">{cant(a.articulos)}</span><span role="cell" className="tabular-nums">{rd(a.valor)}</span>
              <span role="cell" className="flex justify-end gap-1">{op.perm.editar && <><BotonIcono icono="pencil" etiqueta={`Editar ${a.nombre}`} onClick={() => setEd({ id: a.id, nombre: a.nombre, area: a.area })} />
                {a.tipo !== 'central' && <BotonIcono icono={a.activo ? 'eye-off' : 'rotate-ccw'} etiqueta={`${a.activo ? 'Desactivar' : 'Reactivar'} ${a.nombre}`} onClick={() => void guardar({ id: a.id, nombre: a.nombre, area: a.area, activo: !a.activo })} />}</>}</span>
            </div>))}
        </div>}
      </div>
    </Modal>
  );
}
