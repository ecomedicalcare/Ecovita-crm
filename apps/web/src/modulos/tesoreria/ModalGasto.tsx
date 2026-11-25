import { useState } from 'react';
import { ncfGastoValido, type Gasto } from '@ecovita/shared';
import { Alternar, Boton, Interruptor, Modal, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Registrar o editar un gasto (formulario «Gasto» del CRM): fecha y vencimiento, proveedor, RNC y NCF validados, concepto,
 * centro de costo, monto + ITBIS = total, cuenta contable, estado y, si está pagado, de dónde salió el dinero.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
export function ModalGasto({ inicial, onCerrar }: { inicial: Partial<Gasto>; onCerrar: (ok: boolean) => void }) {
  const cat = useConsulta('/api/tesoreria/catalogo', api.catalogo).datos;
  const [f, setF] = useState({ id: inicial.id ?? 0, fecha: inicial.fecha ?? hoy(), vence: inicial.vence ?? '', proveedor: inicial.proveedor ?? '', rnc: inicial.rnc ?? '', ncf: inicial.ncf ?? '',
    concepto_id: inicial.concepto_id ?? 0, centro_costo_id: inicial.centro_costo_id ?? 0, monto: inicial.monto ?? 0, itbis: inicial.itbis ?? 0, cuenta_id: inicial.cuenta_id ?? 0,
    estado: inicial.estado ?? 'pendiente', pago_origen: inicial.pago_origen ?? '', tipo_pago_id: inicial.tipo_pago_id ?? 0, descripcion: inicial.descripcion ?? '' });
  const [dup, setDup] = useState(false), [oc, setOc] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const total = Math.round((Number(f.monto) + Number(f.itbis)) * 100) / 100, ncfMal = !!f.ncf && !ncfGastoValido(f.ncf.replace(/\s+/g, ''));
  const ir = async () => {
    setOc(true);
    try { toast('ok', (await api.guardarGasto({ ...f, confirmar_duplicado: dup })).mensaje); onCerrar(true); }
    catch (e) { const x = e as Error & { codigo?: string }; toast(x.codigo === 'duplicado' ? 'warn' : 'error', x.message); } finally { setOc(false); }
  };
  const sel = (k: 'concepto_id' | 'centro_costo_id' | 'cuenta_id' | 'tipo_pago_id', l: string, ops: { id: number; nombre: string; codigo?: string }[] = [], vacio = '—') =>
    <label className="ck-field"><span className="ck-lbl">{l}</span><select className="ck-select" value={f[k]} onChange={(e) => p(k, Number(e.target.value))}>
      <option value={0}>{vacio}</option>{ops.map((o) => <option key={o.id} value={o.id}>{o.codigo ? `${o.codigo} · ` : ''}{o.nombre}</option>)}</select></label>;
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={f.id ? `Gasto ${inicial.numero ?? ''}` : 'Registrar gasto'} subtitulo={f.id && inicial.asiento ? `Asiento ${inicial.asiento}` : 'Con su comprobante fiscal y de dónde salió el dinero'}
      icono="receipt" tamano="lg" onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || !(Number(f.monto) > 0) || ncfMal} onClick={() => void ir()}>Guardar {total > 0 ? api.dinero(total) : ''}</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-grid ck-grid--4 ts-gform">
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" value={f.fecha} onChange={(e) => p('fecha', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Vence el (opcional)</span><input className="ck-input" type="date" min={f.fecha} value={f.vence} onChange={(e) => p('vence', e.target.value)} /></label>
          <label className="ck-field ts-g2"><span className="ck-lbl">Proveedor</span><input className="ck-input" maxLength={200} value={f.proveedor} onChange={(e) => p('proveedor', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">RNC / cédula</span><input className="ck-input" inputMode="numeric" maxLength={13} value={f.rnc} onChange={(e) => p('rnc', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">NCF / e-CF</span><input className={`ck-input${ncfMal ? ' ct-rnc--mal' : ''}`} maxLength={13} value={f.ncf} placeholder="B0100000001" onChange={(e) => p('ncf', e.target.value.toUpperCase())} />
            {ncfMal && <small className="vt-mal">B + 10 dígitos o E + 12</small>}</label>
          {sel('concepto_id', 'Concepto', cat?.conceptos.filter((c) => c.tipo !== 'ingreso'))}
          {sel('centro_costo_id', 'Centro de costo', cat?.centros)}
          <label className="ck-field"><span className="ck-lbl">Monto (sin ITBIS)</span><input className="ck-input vt-num" type="number" min={0} step="0.01" value={f.monto || ''} onChange={(e) => p('monto', Number(e.target.value))} /></label>
          <label className="ck-field"><span className="ck-lbl">ITBIS</span><input className="ck-input vt-num" type="number" min={0} step="0.01" value={f.itbis || ''} onChange={(e) => p('itbis', Number(e.target.value))} /></label>
          <div className="ck-field"><span className="ck-lbl">Total</span><b className="ts-gtotal">{api.dinero(total)}</b></div>
          {sel('cuenta_id', 'Cuenta contable del gasto', cat?.cuentas, 'La del concepto')}
        </div>
        <div className="ck-field"><span className="ck-lbl">Estado</span><Alternar etiqueta="Estado del gasto" valor={f.estado} onCambiar={(v) => p('estado', v as typeof f.estado)}
          opciones={[{ valor: 'pendiente', etiqueta: 'Pendiente de pago', icono: 'hourglass' }, { valor: 'pagado', etiqueta: 'Pagado', icono: 'circle-check' }, { valor: 'anulado', etiqueta: 'Anulado', icono: 'ban' }]} /></div>
        {f.estado === 'pagado' && <div className="ck-grid">
          <label className="ck-field"><span className="ck-lbl">Pagado desde</span><select className="ck-select" value={f.pago_origen} onChange={(e) => p('pago_origen', e.target.value)}>
            <option value="">Elige la caja o el banco…</option>{cat?.origenes.map((o) => <option key={o.valor} value={o.valor}>{o.nombre} · {api.dinero(o.saldo)}</option>)}</select></label>
          {sel('tipo_pago_id', 'Tipo de pago', cat?.tipos_pago)}</div>}
        <label className="ck-field"><span className="ck-lbl">Nota</span><textarea className="ck-textarea" rows={2} maxLength={1000} value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} /></label>
        <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
        {f.estado === 'pagado' && <p className="ck-hint">Al guardarlo pagado se descuenta de la caja o el banco y se crea su asiento. Si luego lo anulas o lo vuelves a pendiente, se revierte.</p>}
      </div>
    </Modal>
  );
}
