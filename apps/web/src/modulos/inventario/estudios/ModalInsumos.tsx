import { useEffect, useState } from 'react';
import type { ArticuloInv, OpcionesInv } from '@ecovita/shared';
import { Autocompletar, Boton, BotonAvance, BotonIcono, Buscador, CajaBusqueda, Campo, Cargando, Codigo, Modal, Seleccion, toast } from '@/kit';
import { Conteo } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ACCIONES, PIE, SUB, TOTAL } from '../clases';
import { buscar, enviar, estudiosIns, insumosDe, type EstudioIns } from '../api';
import { cant, err, rd } from '../util';

/**
 * Insumos por estudio (inventario-4 · M3, decisión I4 de Carlos): se elige un estudio (servicio de Ítems) y se dice qué
 * consume, cuánto y de qué almacén. Al completar la cita en la Agenda se descuenta solo; si la cita se reabre, vuelve.
 */
interface Fila { articulo_id: number; nombre: string; codigo: string; unidad: string; cantidad: string; almacen_id: string; costo: number }
const buscarArt = (q: string) => buscar(q).catch(() => [] as ArticuloInv[]);

export function ModalInsumos({ abierto, op, onCerrar }: { abierto: boolean; op: OpcionesInv; onCerrar: () => void }) {
  const [q, setQ] = useState(''), [ests, setEsts] = useState<EstudioIns[] | null>(null), [sel, setSel] = useState<EstudioIns | null>(null);
  const [filas, setFilas] = useState<Fila[]>([]), [txt, setTxt] = useState(''), [cargando, setCargando] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const t = window.setTimeout(() => void estudiosIns(q.trim()).then(setEsts).catch(() => setEsts([])), 250);
    return () => window.clearTimeout(t);
  }, [q, abierto]);
  const elegir = (e: EstudioIns) => {
    setSel(e); setCargando(true);
    void insumosDe(e.id).then((xs) => setFilas(xs.map((x) => ({ articulo_id: x.articulo_id, nombre: x.nombre, codigo: x.codigo, unidad: x.unidad, cantidad: String(x.cantidad), almacen_id: x.almacen_id ? String(x.almacen_id) : '', costo: x.costo }))))
      .catch((x) => toast('error', err(x))).finally(() => setCargando(false));
  };
  const agregar = (a: ArticuloInv) => {
    if (filas.some((f) => f.articulo_id === a.id)) return toast('info', `«${a.nombre}» ya está en la lista.`);
    setFilas([...filas, { articulo_id: a.id, nombre: a.nombre, codigo: a.codigo, unidad: a.unidad, cantidad: '1', almacen_id: '', costo: a.costo_unitario }]); setTxt('');
  };
  const poner = (i: number, c: Partial<Fila>) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...c } : f)));
  const guardar = async () => {
    try {
      const r = await enviar<{ msg: string }>('guardar_insumos', { item_id: sel!.id, lineas: filas.map((f) => ({ articulo_id: f.articulo_id, cantidad: Number(f.cantidad), almacen_id: Number(f.almacen_id) || null })) });
      toast('ok', r.msg); setEsts((xs) => xs?.map((x) => (x.id === sel!.id ? { ...x, insumos: filas.length } : x)) ?? null);
    } catch (e) { toast('error', err(e, 'No se pudo guardar.')); throw e; }
  };
  const costo = filas.reduce((s, f) => s + (Number(f.cantidad) || 0) * f.costo, 0);
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="xl" icono="scan-line" titulo="Insumos por estudio"
      subtitulo="Lo que consume cada estudio: se descuenta solo al completar la cita en la Agenda."
      pie={sel ? <div className={PIE}><span className={TOTAL}><small>Costo en insumos por estudio</small><b>{rd(costo)}</b></span><span className={ACCIONES}><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>
        {op.perm.editar && <BotonAvance icono="save" onClick={guardar} listoTexto="Guardado">Guardar insumos</BotonAvance>}</span></div> : <Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      <div className="grid min-h-88 grid-cols-1 gap-4 md:grid-cols-iv-insumos">
        <aside className="flex min-w-0 flex-col gap-2">
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar estudio…" etiqueta="Buscar estudio" clase="flex-none" />
          {!ests ? <Cargando n={2} /> : !ests.length ? <p className={cn(SUB, 'm-0 text-sm')}>No hay estudios en Ítems (Productos y servicios).</p>
            : <ul className="m-0 grid max-h-conteo list-none gap-1 overflow-auto p-0" role="listbox" aria-label="Estudios">{ests.map((e) => (
              <li key={e.id}><button type="button" role="option" aria-selected={sel?.id === e.id} onClick={() => elegir(e)}
                className={cn('flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border px-2 py-2 text-left text-inherit focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  sel?.id === e.id ? 'border-primary bg-muted' : 'border-transparent bg-transparent hover:bg-muted')}>
                <span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">{e.nombre}</b><small className={SUB}>{e.categoria || 'Sin categoría'}</small></span>{e.insumos > 0 && <Conteo>{e.insumos}</Conteo>}</button></li>))}</ul>}
        </aside>
        <section className="flex min-w-0 flex-col gap-4">
          {!sel ? <Vacio icono="mouse-pointer-click" titulo="Elige un estudio" detalle="Por ejemplo: «TAC de abdomen con contraste» consume 1 frasco de contraste, 1 jeringa y 1 catéter." /> : <>
            <h3 className="m-0 flex flex-col text-base">{sel.nombre}<small className={cn(SUB, 'font-medium')}>{sel.categoria}</small></h3>
            {op.perm.editar && <CajaBusqueda>
              <Autocompletar<ArticuloInv> texto={txt} onTexto={setTxt} buscar={buscarArt} placeholder="Agregar artículo (nombre o código)…" aria-label="Agregar insumo"
                pintar={(a) => <span className="flex flex-col"><b>{a.nombre}</b><small className={SUB}>{a.codigo} · hay {cant(a.stock_actual)} {a.unidad}</small></span>} elegir={agregar} /></CajaBusqueda>}
            {cargando ? <Cargando n={2} /> : !filas.length ? <p className={cn(SUB, 'm-0 text-sm')}>Este estudio todavía no descuenta insumos.</p>
              : <ol className="m-0 grid list-none gap-2 p-0">{filas.map((f, i) => (
                <li key={f.articulo_id} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-border bg-card p-4 lg:grid-cols-iv-insumo-ed">
                  <span className="col-span-full flex min-w-0 flex-col items-start gap-1 self-center lg:col-span-1"><b className="text-sm">{f.nombre}</b><Codigo>{f.codigo}</Codigo></span>
                  <Campo etiqueta={`Cantidad (${f.unidad})`} type="number" min="0.01" step="0.01" inputMode="decimal" value={f.cantidad} disabled={!op.perm.editar}
                    onChange={(e) => poner(i, { cantidad: e.target.value })} aria-label={`Cantidad de ${f.nombre}`} />
                  <Seleccion etiqueta="Sale de" valor={f.almacen_id} deshabilitada={!op.perm.editar} onCambiar={(v) => poner(i, { almacen_id: v })}
                    opciones={[{ valor: '', etiqueta: 'El almacén del área del estudio' }, ...op.almacenes.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))]} />
                  {op.perm.editar && <BotonIcono icono="x" etiqueta={`Quitar ${f.nombre}`} onClick={() => setFilas(filas.filter((_, j) => j !== i))} />}
                </li>))}</ol>}
          </>}
        </section>
      </div>
    </Modal>
  );
}
