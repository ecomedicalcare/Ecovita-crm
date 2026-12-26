import { useEffect, useState } from 'react';
import type { OpcionesInv, OrdenCompraDet } from '@ecovita/shared';
import { Boton, BotonAvance, Campo, CampoArea, Codigo, Fecha, Modal, Seleccion, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ACCIONES, FORM, PIE, REJILLA_2, SUB, TOTAL } from '../clases';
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
      pie={<div className={PIE}><span className={TOTAL}><small>Entra por</small><b>{rd(total)}</b></span><span className={ACCIONES}><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <BotonAvance icono="package-check" onClick={recibir} ocupadoTexto="Registrando…" listoTexto="Recibido">Registrar entrada</BotonAvance></span></div>}>
      <div className={FORM}>
        <div className={cn(REJILLA_2, 'items-end')}>
          <Seleccion etiqueta="Almacén que recibe" valor={alm ? String(alm) : ''} onCambiar={(v) => setAlm(Number(v) || 0)} opciones={op.almacenes.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))} />
          <div className="flex flex-wrap gap-2">
            <Boton variante="ghost" tamano="sm" icono="check-check" onClick={() => setFilas((fs) => fs.map((f) => ({ ...f, cantidad: String(f.pendiente) })))}>Llegó todo</Boton>
            <Boton variante="ghost" tamano="sm" icono="eraser" onClick={() => setFilas((fs) => fs.map((f) => ({ ...f, cantidad: '' })))}>Vaciar</Boton></div>
        </div>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">{filas.map((f, i) => (
          <li key={f.linea_id} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-border bg-card p-4 lg:grid-cols-iv-recibir">
            <span className="col-span-full flex min-w-0 items-center gap-2 self-center lg:col-span-1"><CajaIcono icono="package" /><span className="grid min-w-0"><b className="truncate text-sm">{f.nombre}</b><small className={SUB}><Codigo>{f.codigo}</Codigo> · faltan {cant(f.pendiente)} {f.unidad}</small></span></span>
            <Campo etiqueta="Llegó" type="number" min="0" step="0.01" max={f.pendiente} inputMode="decimal" value={f.cantidad} onChange={(e) => poner(i, { cantidad: e.target.value })} aria-label={`Cantidad recibida de ${f.nombre}`} />
            <Campo etiqueta="Costo RD$" type="number" min="0" step="0.01" inputMode="decimal" value={f.costo} onChange={(e) => poner(i, { costo: e.target.value })} aria-label={`Costo de ${f.nombre}`} />
            <Campo etiqueta="Lote" value={f.lote} maxLength={60} placeholder="Opcional" onChange={(e) => poner(i, { lote: e.target.value })} aria-label={`Lote de ${f.nombre}`} />
            <Fecha etiqueta="Vence" valor={f.vencimiento} onCambiar={(v) => poner(i, { vencimiento: v })} />
            <span className="grid text-left tabular-nums lg:col-span-full lg:text-right"><small className={SUB}>Subtotal</small><b className="text-sm">{rd((Number(f.cantidad) || 0) * (Number(f.costo) || 0))}</b></span>
          </li>))}</ol>
        <CampoArea etiqueta="Notas" ayuda="Conduce, factura, quién entregó…" rows={2} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>
    </Modal>
  );
}
