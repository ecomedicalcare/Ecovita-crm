import { useEffect, useRef, useState } from 'react';
import { SUBTIPOS_INV, type OpcionesInv } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { registrar, type PedidoMov } from './api';
import { Firmas, type FirmasRef } from './Firmas';
import { Lineas, nuevaLinea, type LineaMov } from './Lineas';
import { cant, err, rd } from './util';

/**
 * Entrada o salida de varias líneas en un comprobante ENT-/SAL-AAAA-00001 (ivMovModal del CRM): motivo, proveedor o área
 * que recibe y quién recibe, referencia, líneas (buscar o escanear), notas y dos firmas opcionales. Al guardar ofrece el PDF.
 */
interface Props { pedido: PedidoMov | null; op: OpcionesInv; onCerrar: () => void; comprobante: (numero: string) => void }
const SIN_AREA = ['merma', 'vencido', 'devolucion_prov', 'ajuste'];

export function ModalMov({ pedido, op, onCerrar, comprobante }: Props) {
  const [tipo, setTipo] = useState<'entrada' | 'salida'>('entrada'), [sub, setSub] = useState('compra'), [lineas, setLineas] = useState<LineaMov[]>([]);
  const [d, setD] = useState({ proveedor: '', referencia: '', area_destino: '', receptor_nombre: '', notas: '' }), [firmar, setFirmar] = useState(false), [ocupado, setOcupado] = useState(false);
  const firmas = useRef<FirmasRef>(null), ent = tipo === 'entrada';
  useEffect(() => {
    if (!pedido) return;
    setTipo(pedido.tipo); setSub(pedido.subtipo ?? (pedido.tipo === 'entrada' ? 'compra' : 'consumo')); setFirmar(false);
    setLineas((pedido.articulos ?? []).map((x) => nuevaLinea(x.a, x.cantidad ?? 1)));
    setD({ proveedor: pedido.articulos?.length === 1 ? pedido.articulos[0]!.a.proveedor : '', referencia: '', area_destino: '', receptor_nombre: '', notas: '' });
  }, [pedido]);
  const cambiarTipo = (t: 'entrada' | 'salida') => { setTipo(t); setSub(t === 'entrada' ? 'compra' : 'consumo'); };
  const poner = (k: keyof typeof d, v: string) => setD((x) => ({ ...x, [k]: v }));
  const total = lineas.reduce((a, l) => a + (Number(l.cantidad) || 0) * (ent ? Number(l.costo) || l.a.costo_unitario : l.a.costo_unitario), 0);
  const piezas = lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0);
  const antesDeCerrar = async () => !lineas.length || (await confirmar({ title: '¿Cerrar sin registrar?', text: 'Se perderán las líneas de este comprobante.', confirmButtonText: 'Cerrar sin registrar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const guardar = async () => {
    if (!lineas.length) return toast('warn', 'Agrega al menos un artículo.');
    const mala = lineas.find((l) => !(Number(l.cantidad) > 0));
    if (mala) return toast('warn', `«${mala.a.nombre}»: la cantidad debe ser mayor que cero.`);
    const falta = !ent && lineas.find((l) => Number(l.cantidad) > l.a.stock_actual);
    if (falta) return toast('warn', `«${falta.a.nombre}»: solo hay ${cant(falta.a.stock_actual)} ${falta.a.unidad}.`);
    if (!ent && !d.area_destino && !SIN_AREA.includes(sub)) return toast('warn', 'Indica el área que recibe la salida.');
    setOcupado(true);
    try {
      const r = await registrar({ doc: { tipo, subtipo: sub, ...d, ...(firmar ? firmas.current?.leer() : {}) },
        lineas: lineas.map((l) => ({ articulo_id: l.a.id, cantidad: Number(l.cantidad), costo_unitario: ent ? l.costo : '', lote: l.lote, vencimiento: l.vencimiento })) });
      setLineas([]); onCerrar();
      const x = await confirmar({ icon: 'success', title: r.msg, text: `Total ${rd(r.total)}. ¿Quieres el comprobante en PDF?`, confirmButtonText: 'Ver comprobante', cancelButtonText: 'Ahora no' });
      if (x.isConfirmed) comprobante(r.numero);
    } catch (x) { toast('error', err(x, 'No se pudo registrar.')); } finally { setOcupado(false); }
  };
  const subs = Object.entries(SUBTIPOS_INV[tipo]);
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" acento={ent ? '#059669' : '#ea580c'} icono={ent ? 'package-plus' : 'package-minus'}
      titulo={ent ? 'Registrar entrada' : 'Registrar salida'} subtitulo={ent ? 'Lo que llega al almacén: compras, donaciones, devoluciones. El costo se promedia solo.' : 'Lo que sale del almacén: consumo de un área, uso en estudios, merma o vencido.'}
      pie={<div className="iv-pie"><span className="iv-pie__tot"><small>{lineas.length} línea(s) · {cant(piezas)} unidad(es)</small><b>{rd(total)}</b></span>
        <span className="iv-pie__r"><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!lineas.length} onClick={() => void guardar()}>Registrar {ent ? 'entrada' : 'salida'}</Boton></span></div>}>
      <div className="iv-form">
        <div className="iv-mov-cab">
          <Alternar opciones={[{ valor: 'entrada', etiqueta: 'Entrada', icono: 'package-plus' }, { valor: 'salida', etiqueta: 'Salida', icono: 'package-minus' }]} valor={tipo}
            onCambiar={(v) => cambiarTipo(v as 'entrada' | 'salida')} etiqueta="Tipo de movimiento" />
          <div className="iv-motivos" role="radiogroup" aria-label="Motivo">{subs.map(([k, s]) => (
            <button key={k} type="button" role="radio" aria-checked={sub === k} className={`iv-motivo${sub === k ? ' is-on' : ''}`} onClick={() => setSub(k)}><Icono n={s.ico} /> {s.l}</button>))}</div>
        </div>
        <div className="ck-grid ck-grid--3">
          {ent ? <label className="ck-field"><span className="ck-label">Proveedor</span><input className="ck-input" value={d.proveedor} maxLength={150} list="ivProvM" placeholder="Opcional" onChange={(e) => poner('proveedor', e.target.value)} /></label>
            : <label className="ck-field"><span className="ck-label">Área que recibe{!SIN_AREA.includes(sub) && <span className="req"> *</span>}</span>
              <select className="ck-select" value={d.area_destino} onChange={(e) => poner('area_destino', e.target.value)}><option value="">{SIN_AREA.includes(sub) ? 'No aplica' : 'Elige el área…'}</option>{op.areas.map((a) => <option key={a}>{a}</option>)}</select></label>}
          {!ent && <label className="ck-field"><span className="ck-label">Quién recibe</span><input className="ck-input" value={d.receptor_nombre} maxLength={150} placeholder="Nombre de quien retira" onChange={(e) => poner('receptor_nombre', e.target.value)} /></label>}
          <label className="ck-field"><span className="ck-label">Referencia</span><input className="ck-input" value={d.referencia} maxLength={100} placeholder={ent ? 'Factura, conduce u orden…' : 'Solicitud, estudio…'} onChange={(e) => poner('referencia', e.target.value)} /></label>
          {ent && <label className="ck-field"><span className="ck-label">Quién entrega</span><input className="ck-input" value={d.receptor_nombre} maxLength={150} placeholder="Opcional" onChange={(e) => poner('receptor_nombre', e.target.value)} /></label>}
        </div>
        <datalist id="ivProvM">{op.proveedores.map((x) => <option key={x} value={x} />)}</datalist>
        <Lineas tipo={tipo} lineas={lineas} setLineas={setLineas} />
        <label className="ck-field"><span className="ck-label">Notas</span><textarea className="ck-textarea" rows={2} maxLength={2000} value={d.notas} placeholder="Opcional" onChange={(e) => poner('notas', e.target.value)} /></label>
        <div className="iv-firmar">
          <label className="iv-check"><input type="checkbox" checked={firmar} onChange={(e) => setFirmar(e.target.checked)} /> <span><b>Firmar en pantalla</b><small>Firmas de quien entrega y quien recibe en el comprobante</small></span></label>
          {firmar && <Firmas ref={firmas} activo={firmar} tipo={tipo} responsable={op.usuario} receptor={d.receptor_nombre} />}
        </div>
      </div>
    </Modal>
  );
}
