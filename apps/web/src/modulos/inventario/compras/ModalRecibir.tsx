import { useEffect, useState } from 'react';
import type { OpcionesInv, OrdenCompraDet } from '@ecovita/shared';
import { Boton, BotonAvance, Icono, Modal, toast } from '@/kit';
import { enviar } from '../api';
import { cant, err, rd } from '../util';

/**
 * Recibir una orden (todo o lo que llegó): por línea la cantidad (lo pendiente por defecto), costo, lote y vencimiento; el
 * almacén que recibe. Crea la entrada ENT- ligada a la orden; si falta algo, la orden queda «Recibida en parte».
 */
interface Fila { linea_id: number; nombre: string; codigo: string; unidad: string; pendiente: number; cantidad: string; costo: string; lote: string; vencimiento: string }
interface Props { orden: OrdenCompraDet | null; op: OpcionesInv; onCerrar: () => void; listo: (doc: string) => void }

export function ModalRecibir({ orden, op, onCerrar, listo }: Props) {
  const [filas, setFilas] = useState<Fila[]>([]), [alm, setAlm] = useState(0), [notas, setNotas] = useState('');
  useEffect(() => {
    if (!orden) return;
    setAlm(orden.almacen_id ?? op.almacenes.find((x) => x.tipo === 'central')?.id ?? 0); setNotas('');
    setFilas(orden.lineas.filter((l) => l.pendiente > 0).map((l) => ({ linea_id: l.id, nombre: l.nombre, codigo: l.codigo, unidad: l.unidad, pendiente: l.pendiente,
      cantidad: String(l.pendiente), costo: String(l.costo_unitario), lote: '', vencimiento: '' })));
  }, [orden]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (i: number, c: Partial<Fila>) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...c } : f)));
  const total = filas.reduce((s, f) => s + (Number(f.cantidad) || 0) * (Number(f.costo) || 0), 0);
  const recibir = async () => {
    const ls = filas.filter((f) => Number(f.cantidad) > 0);
    if (!ls.length) { toast('warn', 'Indica cuánto llegó de al menos un artículo.'); throw new Error('vacío'); }
    const mal = ls.find((f) => Number(f.cantidad) > f.pendiente);
    if (mal) { toast('warn', `«${mal.nombre}»: llegaron más de los ${cant(mal.pendiente)} que faltaban.`); throw new Error('de más'); }
    try {
      const r = await enviar<{ numero: string; msg: string }>('recibir_orden', { id: orden!.id, almacen_id: alm, notas,
        lineas: ls.map((f) => ({ linea_id: f.linea_id, cantidad: Number(f.cantidad), costo_unitario: f.costo, lote: f.lote, vencimiento: f.vencimiento })) });
      toast('ok', r.msg); onCerrar(); listo(r.numero);
    } catch (e) { toast('error', err(e, 'No se pudo recibir.')); throw e; }
  };
  return (
    <Modal abierto={!!orden} onCerrar={onCerrar} tamano="xl" acento="#047857" icono="package-check" titulo={`Recibir ${orden?.numero ?? ''}`}
      subtitulo={orden ? `${orden.proveedor} · lo que llegue entra al inventario con su lote y vencimiento` : undefined}
      pie={<><span className="iv-oc__tot">Entra por <b>{rd(total)}</b></span><span className="iv-oc__esp" /><Boton onClick={onCerrar}>Cancelar</Boton>
        <BotonAvance icono="package-check" onClick={recibir} ocupadoTexto="Registrando…" listoTexto="Recibido">Registrar entrada</BotonAvance></>}>
      <div className="ck-apilado iv-rec">
        <div className="iv-oc__datos">
          <div className="ck-field"><label className="ck-label" htmlFor="recAlm">Almacén que recibe</label>
            <select id="recAlm" className="ck-select" value={alm || ''} onChange={(e) => setAlm(Number(e.target.value) || 0)}>{op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
          <div className="ck-field iv-rec__todo"><span className="ck-label">Atajos</span><div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
            <Boton tamano="sm" icono="check-check" onClick={() => setFilas((fs) => fs.map((f) => ({ ...f, cantidad: String(f.pendiente) })))}>Llegó todo</Boton>
            <Boton tamano="sm" variante="ghost" icono="eraser" onClick={() => setFilas((fs) => fs.map((f) => ({ ...f, cantidad: '' })))}>Vaciar</Boton></div></div>
        </div>
        <ol className="iv-lins is-ent iv-rec__l">{filas.map((f, i) => (
          <li key={f.linea_id} className="iv-lin">
            <span className="iv-lin__art"><span className="iv-ac__ico"><Icono n="package" /></span><span><b>{f.nombre}</b><small><span className="ck-code">{f.codigo}</span> · faltan {cant(f.pendiente)} {f.unidad}</small></span></span>
            <label className="iv-lin__f"><span>Llegó</span><input className="ck-input" type="number" min="0" step="0.01" max={f.pendiente} inputMode="decimal" value={f.cantidad} onChange={(e) => poner(i, { cantidad: e.target.value })} aria-label={`Cantidad recibida de ${f.nombre}`} /></label>
            <label className="iv-lin__f"><span>Costo RD$</span><input className="ck-input" type="number" min="0" step="0.01" inputMode="decimal" value={f.costo} onChange={(e) => poner(i, { costo: e.target.value })} /></label>
            <label className="iv-lin__f"><span>Lote</span><input className="ck-input" value={f.lote} maxLength={60} placeholder="Opcional" onChange={(e) => poner(i, { lote: e.target.value })} /></label>
            <label className="iv-lin__f"><span>Vence</span><input className="ck-input ck-date" type="date" value={f.vencimiento} onChange={(e) => poner(i, { vencimiento: e.target.value })} /></label>
            <span className="iv-lin__sub"><small>Subtotal</small><b>{rd((Number(f.cantidad) || 0) * (Number(f.costo) || 0))}</b></span>
          </li>))}</ol>
        <div className="ck-field"><label className="ck-label" htmlFor="recNotas">Notas <small className="ck-muted">(conduce, factura, quién entregó…)</small></label>
          <textarea id="recNotas" className="ck-input" rows={2} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)} /></div>
      </div>
    </Modal>
  );
}
