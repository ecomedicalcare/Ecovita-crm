import { useEffect, useState } from 'react';
import type { ArticuloInv, OpcionesInv, OrdenCompraDet } from '@ecovita/shared';
import { Boton, BotonAvance, Icono, Modal, toast } from '@/kit';
import { enviar } from '../api';
import { Lineas, nuevaLinea, type LineaMov } from '../Lineas';
import { err, rd } from '../util';

/**
 * Nueva orden de compra o editar el borrador (inventario-3 · M2): proveedor del catálogo, almacén que recibe, fecha esperada,
 * notas y líneas (buscar o escanear; cantidad y costo). Desde «Por reponer» llega con lo sugerido hasta el máximo y el
 * proveedor más frecuente de esos artículos. «Guardar y enviar» la deja lista para el proveedor.
 */
export interface PedidoOC { editar?: OrdenCompraDet; articulos?: ArticuloInv[] }
interface Props { pedido: PedidoOC | null; op: OpcionesInv; onCerrar: () => void; listo: (id: number) => void; proveedores: () => void }

export function ModalOrden({ pedido, op, onCerrar, listo, proveedores }: Props) {
  const [prov, setProv] = useState(0), [alm, setAlm] = useState(0), [fecha, setFecha] = useState(''), [notas, setNotas] = useState('');
  const [lineas, setLineas] = useState<LineaMov[]>([]);
  useEffect(() => {
    if (!pedido) return;
    const e = pedido.editar, as = pedido.articulos ?? [];
    const frec = new Map<string, number>(); for (const a of as) if (a.proveedor) frec.set(a.proveedor, (frec.get(a.proveedor) ?? 0) + 1);
    const top = [...frec.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
    setProv(e?.proveedor_id ?? op.proveedores_cat.find((p) => p.nombre === top)?.id ?? 0);
    setAlm(e?.almacen_id ?? op.almacenes.find((x) => x.tipo === 'central')?.id ?? 0);
    setFecha(e?.fecha_esperada ?? ''); setNotas(e?.notas ?? '');
    setLineas(e ? e.lineas.map((l) => ({ ...nuevaLinea({ id: l.articulo_id, nombre: l.nombre, codigo: l.codigo, unidad: l.unidad, costo_unitario: l.costo_unitario, stock_actual: 0, sugerido: 0, cat_ico: 'package', cat_color: '#0e7490' } as ArticuloInv, l.cantidad), costo: String(l.costo_unitario) }))
      : as.map((a) => nuevaLinea(a, a.sugerido > 0 ? a.sugerido : Math.max(1, a.stock_minimo - a.stock_actual))));
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.costo) || l.a.costo_unitario || 0), 0);
  const guardar = async (y: boolean) => {
    if (!prov) { toast('warn', 'Elige el proveedor.'); throw new Error('sin proveedor'); }
    if (!lineas.length) { toast('warn', 'Agrega al menos un artículo.'); throw new Error('sin líneas'); }
    try {
      const r = await enviar<{ id: number; numero: string; msg: string }>('guardar_orden', { id: pedido?.editar?.id ?? 0, proveedor_id: prov, almacen_id: alm || null, fecha_esperada: fecha, notas,
        lineas: lineas.map((l) => ({ articulo_id: l.a.id, cantidad: Number(l.cantidad) || 0, costo_unitario: l.costo === '' ? l.a.costo_unitario : Number(l.costo) })) });
      if (y) await enviar('estado_orden', { id: r.id, accion: 'enviar' });
      toast('ok', y ? `Orden ${r.numero} lista y marcada como enviada.` : r.msg);
      onCerrar(); listo(r.id);
    } catch (e) { toast('error', err(e, 'No se pudo guardar la orden.')); throw e; }
  };
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} tamano="xl" acento="#0e7490" icono="clipboard-list"
      titulo={pedido?.editar ? `Editar ${pedido.editar.numero}` : 'Nueva orden de compra'} subtitulo="Lo que se pide al proveedor; al llegar se recibe y entra al inventario."
      pie={<><span className="iv-oc__tot">Total <b>{rd(total)}</b></span><span className="iv-oc__esp" />
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <BotonAvance variante="ghost" icono="save" onClick={() => guardar(false)} ocupadoTexto="Guardando…" listoTexto="Guardada">Guardar borrador</BotonAvance>
        <BotonAvance icono="send" onClick={() => guardar(true)} ocupadoTexto="Guardando…" listoTexto="Enviada">Guardar y enviar</BotonAvance></>}>
      <div className="iv-oc ck-apilado">
        <div className="iv-oc__datos">
          <div className="ck-field"><label className="ck-label" htmlFor="ocProv">Proveedor</label>
            <div className="iv-oc__prov"><select id="ocProv" className="ck-select" value={prov || ''} onChange={(e) => setProv(Number(e.target.value) || 0)}>
              <option value="">— Elige el proveedor —</option>{op.proveedores_cat.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
              <Boton variante="ghost" icono="plus" onClick={proveedores}>Proveedores</Boton></div></div>
          <div className="ck-field"><label className="ck-label" htmlFor="ocAlm">Recibe en</label>
            <select id="ocAlm" className="ck-select" value={alm || ''} onChange={(e) => setAlm(Number(e.target.value) || 0)}>
              {op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
          <div className="ck-field"><label className="ck-label" htmlFor="ocFecha">Fecha esperada <small className="ck-muted">(opcional)</small></label>
            <input id="ocFecha" type="date" className="ck-input ck-date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
        </div>
        <Lineas tipo="entrada" compra almacen={alm} lineas={lineas} setLineas={setLineas} />
        <div className="ck-field"><label className="ck-label" htmlFor="ocNotas"><Icono n="message-square" /> Notas para el proveedor <small className="ck-muted">(salen en el PDF)</small></label>
          <textarea id="ocNotas" className="ck-input" rows={2} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Condiciones, forma de entrega, contacto…" /></div>
      </div>
    </Modal>
  );
}
