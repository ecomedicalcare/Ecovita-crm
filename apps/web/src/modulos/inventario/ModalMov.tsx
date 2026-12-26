import { useEffect, useRef, useState } from 'react';
import { SUBTIPOS_INV, type OpcionesInv } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoArea, Modal, Seleccion, confirmar, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { ACCIONES, CASILLA, FORM, PIE, REJILLA_3, TOTAL } from './clases';
import { registrar, type PedidoMov, type TipoMovUi } from './api';
import { Firmas, type FirmasRef } from './Firmas';
import { Lineas, nuevaLinea, type LineaMov } from './Lineas';
import { cant, err, rd } from './util';

/**
 * Entrada, salida o transferencia de varias líneas en un comprobante ENT-/SAL-/TRF-AAAA-00001 (ivMovModal del CRM + inventario-2):
 * almacén (el que recibe, del que sale o los dos), motivo, proveedor o área que recibe y quién recibe, referencia, líneas (buscar
 * o escanear; en salidas y transferencias, lote elegible o FEFO), notas y dos firmas opcionales. Al guardar ofrece el PDF.
 */
interface Props { pedido: PedidoMov | null; op: OpcionesInv; onCerrar: () => void; comprobante: (numero: string) => void }
const SIN_AREA = ['merma', 'vencido', 'devolucion_prov', 'ajuste'];
const ACENTO: Record<TipoMovUi, [string, string, string, string]> = {
  entrada: ['#059669', 'package-plus', 'Registrar entrada', 'Lo que llega al almacén: compras, donaciones, devoluciones. El costo se promedia solo.'],
  salida: ['#ea580c', 'package-minus', 'Registrar salida', 'Lo que sale del almacén: consumo de un área, uso en estudios, merma o vencido. Sale primero lo que vence antes.'],
  transferencia: ['#2563eb', 'arrow-right-left', 'Transferir entre almacenes', 'Mueve existencias del almacén central a un área (o entre áreas) con sus lotes. No cambia el total ni el costo.'],
};

export function ModalMov({ pedido, op, onCerrar, comprobante }: Props) {
  const central = op.almacenes.find((a) => a.tipo === 'central')?.id ?? op.almacenes[0]?.id ?? 0;
  const [tipo, setTipo] = useState<TipoMovUi>('entrada'), [sub, setSub] = useState('compra'), [lineas, setLineas] = useState<LineaMov[]>([]);
  const [alm, setAlm] = useState(central), [dest, setDest] = useState(0);
  const [d, setD] = useState({ proveedor: '', referencia: '', area_destino: '', receptor_nombre: '', notas: '' }), [firmar, setFirmar] = useState(false), [ocupado, setOcupado] = useState(false);
  const firmas = useRef<FirmasRef>(null), ent = tipo === 'entrada', trf = tipo === 'transferencia';
  useEffect(() => {
    if (!pedido) return;
    setTipo(pedido.tipo); setSub(pedido.subtipo ?? (pedido.tipo === 'entrada' ? 'compra' : 'consumo')); setFirmar(false); setAlm(pedido.almacen_id || central); setDest(0);
    setLineas((pedido.articulos ?? []).map((x) => nuevaLinea(x.a, x.cantidad ?? 1, x.lote_id)));
    setD({ proveedor: pedido.articulos?.length === 1 ? pedido.articulos[0]!.a.proveedor : '', referencia: '', area_destino: '', receptor_nombre: '', notas: '' });
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiarTipo = (t: TipoMovUi) => { setTipo(t); setSub(t === 'entrada' ? 'compra' : 'consumo'); setLineas((ls) => ls.map((l) => ({ ...l, lote_id: '' }))); };
  const cambiarAlm = (v: number) => { setAlm(v); setLineas((ls) => ls.map((l) => ({ ...l, lote_id: '' }))); if (v === dest) setDest(0); };
  const poner = (k: keyof typeof d, v: string) => setD((x) => ({ ...x, [k]: v }));
  const total = lineas.reduce((a, l) => a + (Number(l.cantidad) || 0) * (ent ? Number(l.costo) || l.a.costo_unitario : l.a.costo_unitario), 0);
  const piezas = lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0), [color, ico, tit, subt] = ACENTO[tipo];
  const antesDeCerrar = async () => !lineas.length || (await confirmar({ title: '¿Cerrar sin registrar?', text: 'Se perderán las líneas de este comprobante.', confirmButtonText: 'Cerrar sin registrar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const guardar = async () => {
    if (!lineas.length) return toast('warn', 'Agrega al menos un artículo.');
    const mala = lineas.find((l) => !(Number(l.cantidad) > 0));
    if (mala) return toast('warn', `«${mala.a.nombre}»: la cantidad debe ser mayor que cero.`);
    if (tipo === 'salida' && !d.area_destino && !SIN_AREA.includes(sub)) return toast('warn', 'Indica el área que recibe la salida.');
    if (trf && !dest) return toast('warn', 'Elige el almacén que recibe.');
    setOcupado(true);
    try {
      const r = await registrar({ doc: { tipo, subtipo: trf ? 'transferencia' : sub, ...d, almacen_id: alm, almacen_destino_id: trf ? dest : undefined, ...(firmar ? firmas.current?.leer() : {}) },
        lineas: lineas.map((l) => ({ articulo_id: l.a.id, cantidad: Number(l.cantidad), costo_unitario: ent ? l.costo : '', lote: l.lote, vencimiento: l.vencimiento, lote_id: ent ? undefined : Number(l.lote_id) || undefined })) });
      setLineas([]); onCerrar();
      const x = await confirmar({ icon: 'success', title: r.msg, text: `Total ${rd(r.total)}. ¿Quieres el comprobante en PDF?`, confirmButtonText: 'Ver comprobante', cancelButtonText: 'Ahora no' });
      if (x.isConfirmed) comprobante(r.numero);
    } catch (x) { toast('error', err(x, 'No se pudo registrar.')); } finally { setOcupado(false); }
  };
  const subs = trf ? [] : Object.entries(SUBTIPOS_INV[tipo]);
  const opAlm = (excluir = 0) => op.almacenes.filter((a) => a.id !== excluir).map((a) => ({ valor: String(a.id), etiqueta: a.nombre }));
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" acento={color} icono={ico} titulo={tit} subtitulo={subt}
      pie={<div className={PIE}><span className={TOTAL}><small>{lineas.length} línea(s) · {cant(piezas)} unidad(es)</small><b>{rd(total)}</b></span>
        <span className={ACCIONES}><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!lineas.length} onClick={() => void guardar()}>{trf ? 'Transferir' : `Registrar ${ent ? 'entrada' : 'salida'}`}</Boton></span></div>}>
      <div className={FORM}>
        <div className="flex flex-col items-start gap-2">
          <Alternar opciones={[{ valor: 'entrada', etiqueta: 'Entrada', icono: 'package-plus' }, { valor: 'salida', etiqueta: 'Salida', icono: 'package-minus' },
            { valor: 'transferencia', etiqueta: 'Transferencia', icono: 'arrow-right-left' }]} valor={tipo} onCambiar={(v) => cambiarTipo(v as TipoMovUi)} etiqueta="Tipo de movimiento" />
          {!trf && <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Motivo">{subs.map(([k, s]) => (
            <Chip key={k} role="radio" aria-checked={sub === k} aria-pressed={undefined} seleccionado={sub === k} icono={s.ico} onClick={() => setSub(k)}>{s.l}</Chip>))}</div>}
        </div>
        <div className={REJILLA_3}>
          <Seleccion etiqueta={ent ? 'Almacén que recibe' : 'Sale de'} valor={String(alm || '')} onCambiar={(v) => cambiarAlm(Number(v) || 0)} opciones={opAlm()} />
          {trf && <Seleccion etiqueta="Almacén que recibe" obligatorio valor={dest ? String(dest) : ''} onCambiar={(v) => setDest(Number(v) || 0)} placeholder="Elige el almacén…" opciones={opAlm(alm)} />}
          {ent && <Campo etiqueta="Proveedor" value={d.proveedor} maxLength={150} list="ivProvM" placeholder="Opcional" onChange={(e) => poner('proveedor', e.target.value)} />}
          {tipo === 'salida' && <Seleccion etiqueta="Área que recibe" obligatorio={!SIN_AREA.includes(sub)} valor={d.area_destino} onCambiar={(v) => poner('area_destino', v)}
            placeholder={SIN_AREA.includes(sub) ? 'No aplica' : 'Elige el área…'} opciones={[...(SIN_AREA.includes(sub) ? [{ valor: '', etiqueta: 'No aplica' }] : []), ...op.areas.map((a) => ({ valor: a, etiqueta: a }))]} />}
          <Campo etiqueta={ent ? 'Quién entrega' : 'Quién recibe'} value={d.receptor_nombre} maxLength={150} placeholder={ent ? 'Opcional' : 'Nombre de quien retira'} onChange={(e) => poner('receptor_nombre', e.target.value)} />
          <Campo etiqueta="Referencia" value={d.referencia} maxLength={100} placeholder={ent ? 'Factura, conduce u orden…' : 'Solicitud, estudio…'} onChange={(e) => poner('referencia', e.target.value)} />
        </div>
        <datalist id="ivProvM">{op.proveedores.map((x) => <option key={x} value={x} />)}</datalist>
        <Lineas tipo={tipo} almacen={alm} lineas={lineas} setLineas={setLineas} />
        <CampoArea etiqueta="Notas" rows={2} maxLength={2000} value={d.notas} placeholder="Opcional" onChange={(e) => poner('notas', e.target.value)} />
        <div className="flex flex-col gap-4 border-t border-dashed border-border pt-4">
          <label className={CASILLA}><input type="checkbox" checked={firmar} onChange={(e) => setFirmar(e.target.checked)} /> <span><b>Firmar en pantalla</b><small>Firmas de quien entrega y quien recibe en el comprobante</small></span></label>
          {firmar && <Firmas ref={firmas} activo={firmar} tipo={ent ? 'entrada' : 'salida'} responsable={op.usuario} receptor={d.receptor_nombre} />}
        </div>
      </div>
    </Modal>
  );
}
