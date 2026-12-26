import { useEffect, useState } from 'react';
import { Boton, Icono, Modal, Seleccion, fecha, nf, toast } from '@/kit';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { HERRAMIENTA } from '../../comun/clases';
import * as api from '../../api';
import { useImagen } from './imagenes';

/**
 * Comparar con otro estudio del mismo paciente (misma modalidad primero): se elige en un modal (o llega por ?cmp=)
 * y su primera imagen se ve al lado del visor.
 */
export interface Comparado { id: number; titulo: string; archivo: number }
type Previo = Awaited<ReturnType<typeof api.previos>>['estudios'][number];

export function ElegirComparar({ estudioId, abierto, onCerrar, onElegir }: { estudioId: number; abierto: boolean; onCerrar: () => void; onElegir: (c: Comparado) => void }) {
  const [lista, setLista] = useState<Previo[] | null>(null), [sel, setSel] = useState(0), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) void api.previos(estudioId).then((d) => { setLista(d.estudios); setSel(d.estudios[0]?.id ?? 0); }, (e) => toast('error', (e as Error).message)); }, [abierto, estudioId]);
  // Un solo pedido aunque se toque dos veces «Comparar»
  const elegir = () => { if (ocupado) return; setOcupado(true); void cargarComparado(sel).then((c) => { if (c) { onElegir(c); onCerrar(); } }).finally(() => setOcupado(false)); };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Comparar con otro estudio" icono="columns-2" subtitulo="Estudios del mismo paciente (la misma modalidad primero)"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="columns-2" disabled={!sel || ocupado} onClick={elegir}>{ocupado ? 'Abriendo…' : 'Comparar'}</Boton></>}>
      {!lista ? <Skeleton className="h-16" aria-busy="true" />
        : !lista.length ? <p className="m-0 text-sm text-muted-foreground">Este paciente no tiene otros estudios registrados.</p>
        : <Seleccion etiqueta="Estudio" valor={sel ? String(sel) : undefined} onCambiar={(v) => setSel(Number(v))}
          opciones={lista.map((x) => ({ valor: String(x.id), etiqueta: `${x.numero} · ${x.modalidad} · ${x.tipo} (${fecha(x.fecha)}) · ${nf(x.archivos)} ${x.archivos === 1 ? 'imagen' : 'imágenes'}` }))} />}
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
    <div className="visor-escena relative flex flex-col overflow-hidden bg-visor-escena">
      <div className="z-10 flex items-center justify-between gap-2 bg-visor-velo px-4 py-2 text-xs font-bold">
        <span className="min-w-0 truncate">{c.titulo}</span>
        <button type="button" className={HERRAMIENTA} aria-label="Cerrar comparación" title="Cerrar comparación" onClick={cerrar}><Icono n="x" /></button>
      </div>
      {u && u !== 'error' ? <img className="min-h-0 w-full flex-1 object-contain" src={u} alt="Estudio anterior" draggable={false} />
        : <div className="grid flex-1 place-content-center text-visor-tenue" aria-busy={!u}>{u === 'error' ? <b>No se pudo cargar la imagen</b> : <Spinner className="size-8" />}</div>}
    </div>
  );
}
