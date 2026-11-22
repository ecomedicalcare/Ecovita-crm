import { useEffect, useState } from 'react';
import type { ArticuloInv, OpcionesInv } from '@ecovita/shared';
import { Autocompletar, Boton, BotonAvance, BotonIcono, Icono, Modal, toast } from '@/kit';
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
      pie={sel ? <><span className="iv-oc__tot">Costo en insumos por estudio <b>{rd(costo)}</b></span><span className="iv-oc__esp" /><Boton onClick={onCerrar}>Cerrar</Boton>
        {op.perm.editar && <BotonAvance icono="save" onClick={guardar} listoTexto="Guardado">Guardar insumos</BotonAvance>}</> : <Boton onClick={onCerrar}>Cerrar</Boton>}>
      <div className="iv-ins">
        <aside className="iv-ins__est">
          <div className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar estudio…" aria-label="Buscar estudio" /></div>
          {!ests ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !ests.length ? <p className="iv-txt ck-muted">No hay estudios en Ítems (Productos y servicios).</p>
            : <ul className="iv-ins__l" role="listbox" aria-label="Estudios">{ests.map((e) => (
              <li key={e.id}><button type="button" role="option" aria-selected={sel?.id === e.id} className={sel?.id === e.id ? 'is-on' : ''} onClick={() => elegir(e)}>
                <span><b>{e.nombre}</b><small>{e.categoria || 'Sin categoría'}</small></span>{e.insumos > 0 && <span className="ck-tag ck-tag--info">{e.insumos}</span>}</button></li>))}</ul>}
        </aside>
        <section className="iv-ins__ed">
          {!sel ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="mouse-pointer-click" /></div><div className="ck-empty__t">Elige un estudio</div>
            <div className="ck-empty__s">Por ejemplo: «TAC de abdomen con contraste» consume 1 frasco de contraste, 1 jeringa y 1 catéter.</div></div> : <>
            <h3 className="iv-ins__t">{sel.nombre}<small>{sel.categoria}</small></h3>
            {op.perm.editar && <div className="iv-ins__bus"><Icono n="search" />
              <Autocompletar<ArticuloInv> texto={txt} onTexto={setTxt} buscar={buscarArt} placeholder="Agregar artículo (nombre o código)…" aria-label="Agregar insumo"
                pintar={(a) => <span className="iv-ins__ac"><b>{a.nombre}</b><small>{a.codigo} · hay {cant(a.stock_actual)} {a.unidad}</small></span>} elegir={agregar} /></div>}
            {cargando ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !filas.length ? <p className="iv-txt ck-muted">Este estudio todavía no descuenta insumos.</p>
              : <ol className="iv-ins__f">{filas.map((f, i) => (
                <li key={f.articulo_id}>
                  <span className="iv-ins__n"><b>{f.nombre}</b><small className="ck-code">{f.codigo}</small></span>
                  <label className="iv-lin__f"><span>Cantidad ({f.unidad})</span><input className="ck-input" type="number" min="0.01" step="0.01" inputMode="decimal" value={f.cantidad} disabled={!op.perm.editar}
                    onChange={(e) => poner(i, { cantidad: e.target.value })} /></label>
                  <label className="iv-lin__f"><span>Sale de</span><select className="ck-select" value={f.almacen_id} disabled={!op.perm.editar} onChange={(e) => poner(i, { almacen_id: e.target.value })}>
                    <option value="">El almacén del área del estudio</option>{op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
                  {op.perm.editar && <BotonIcono icono="x" etiqueta={`Quitar ${f.nombre}`} onClick={() => setFilas(filas.filter((_, j) => j !== i))} />}
                </li>))}</ol>}
          </>}
        </section>
      </div>
    </Modal>
  );
}
