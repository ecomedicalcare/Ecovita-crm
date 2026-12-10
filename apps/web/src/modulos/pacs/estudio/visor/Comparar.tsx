import { useEffect, useState } from 'react';
import { BotonIcono, Modal, Boton, fecha, toast } from '@/kit';
import * as api from '../../api';
import { useImagen } from './imagenes';

/**
 * Comparar con otro estudio del mismo paciente (misma modalidad primero): se elige en un modal (o llega por ?cmp=)
 * y su primera imagen se ve al lado del visor.
 */
export interface Comparado { id: number; titulo: string; archivo: number }
type Previo = Awaited<ReturnType<typeof api.previos>>['estudios'][number];

export function ElegirComparar({ estudioId, abierto, onCerrar, onElegir }: { estudioId: number; abierto: boolean; onCerrar: () => void; onElegir: (c: Comparado) => void }) {
  const [lista, setLista] = useState<Previo[] | null>(null), [sel, setSel] = useState(0);
  useEffect(() => { if (abierto) void api.previos(estudioId).then((d) => { setLista(d.estudios); setSel(d.estudios[0]?.id ?? 0); }, (e) => toast('error', (e as Error).message)); }, [abierto, estudioId]);
  const elegir = () => void cargarComparado(sel).then((c) => { if (c) { onElegir(c); onCerrar(); } });
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Comparar con otro estudio" icono="columns-2" subtitulo="Estudios del mismo paciente (la misma modalidad primero)"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="columns-2" disabled={!sel} onClick={elegir}>Comparar</Boton></>}>
      {!lista ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : !lista.length ? <p className="ck-muted">Este paciente no tiene otros estudios registrados.</p>
        : <label className="ck-field"><span className="ck-label">Estudio</span><select className="ck-select" value={sel} onChange={(e) => setSel(Number(e.target.value))}>
          {lista.map((x) => <option key={x.id} value={x.id}>{x.numero} · {x.modalidad} · {x.tipo} ({fecha(x.fecha)}) · {x.archivos} img.</option>)}</select></label>}
    </Modal>
  );
}

export async function cargarComparado(id: number): Promise<Comparado | null> {
  try {
    const e = await api.estudio(api.claveEstudio(id)), a = e.archivos.find((x) => x.es_imagen && !x.es_collage) ?? e.archivos.find((x) => x.es_imagen);
    if (!a) { toast('warn', 'Ese estudio no tiene imágenes.'); return null; }
    return { id, titulo: `${e.numero} · ${fecha(e.solicitado)}`, archivo: a.id };
  } catch (x) { toast('error', (x as Error).message); return null; }
}

export function PanelComparar({ c, cerrar }: { c: Comparado; cerrar: () => void }) {
  const u = useImagen(c.archivo);
  return (
    <div className="px-stage px-stage--cmp">
      <div className="px-cmp__head"><span>{c.titulo}</span><BotonIcono icono="x" etiqueta="Cerrar comparación" className="px-tool" onClick={cerrar} /></div>
      {u && u !== 'error' ? <img className="px-cmp__img" src={u} alt="Estudio anterior" draggable={false} />
        : <div className="px-stage__doc"><b>{u === 'error' ? 'No se pudo cargar la imagen' : 'Cargando…'}</b></div>}
    </div>
  );
}
