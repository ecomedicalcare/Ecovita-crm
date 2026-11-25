import { useEffect, useState } from 'react';
import { MOV_BANCO, MOV_CAJA, type CuentaTes, type TipoCuentaTes } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/** Formularios de Tesorería: cuenta (banco o caja chica), movimiento (con contrapartida opcional) y transferencia. */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
function useCat() { return useConsulta('/api/tesoreria/catalogo', api.catalogo).datos; }
const enviarCon = (fn: () => Promise<{ mensaje: string }>, set: (b: boolean) => void, ok: () => void) => async () => {
  set(true); try { toast('ok', (await fn()).mensaje); ok(); } catch (e) { toast('error', (e as Error).message); } finally { set(false); }
};
function Contra({ v, on, opc }: { v: number; on: (n: number) => void; opc: api.Catalogo['cuentas'] }) {
  return <label className="ck-field"><span className="ck-lbl">Contrapartida (asiento contable)</span><select className="ck-select" value={v} onChange={(e) => on(Number(e.target.value))}>
    <option value={0}>Sin asiento por ahora</option>{opc.map((c) => <option key={c.id} value={c.id}>{c.codigo} · {c.nombre}</option>)}</select></label>;
}

export function ModalCuenta({ inicial, onCerrar }: { inicial: Partial<CuentaTes> & { tipo: TipoCuentaTes }; onCerrar: (ok: boolean) => void }) {
  const cat = useCat(), [f, setF] = useState({ tipo: inicial.tipo, id: inicial.id ?? 0, nombre: inicial.tipo === 'banco' ? inicial.detalle ?? '' : inicial.nombre ?? '', numero: inicial.numero ?? '',
    tipo_cuenta: inicial.tipo_cuenta || 'corriente', moneda: inicial.moneda || 'RD$', fondo: inicial.fondo ?? 0, cuenta_contable_id: inicial.cuenta_contable_id ?? 0 }), [oc, setOc] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v })), banco = f.tipo === 'banco';
  const ir = enviarCon(() => api.guardar({ ...f, cuenta_contable_id: f.cuenta_contable_id || null }), setOc, () => onCerrar(true));
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={f.id ? 'Editar cuenta' : banco ? 'Nueva cuenta de banco' : 'Nueva caja chica'} icono={banco ? 'landmark' : 'coins'}
      onSubmit={(e) => { e.preventDefault(); void ir(); }} pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} onClick={() => void ir()}>Guardar</Boton></>}>
      <div className="ck-apilado">
        {!f.id && <div className="ck-field"><span className="ck-lbl">Es</span><Alternar etiqueta="Tipo de cuenta" valor={f.tipo} onCambiar={(v) => p('tipo', v as TipoCuentaTes)}
          opciones={[{ valor: 'banco', etiqueta: 'Cuenta de banco', icono: 'landmark' }, { valor: 'caja', etiqueta: 'Caja chica', icono: 'coins' }]} /></div>}
        <div className="ck-grid">
          <label className="ck-field"><span className="ck-lbl">{banco ? 'Banco' : 'Nombre del fondo'}</span><input className="ck-input" maxLength={120} autoFocus value={f.nombre} onChange={(e) => p('nombre', e.target.value)} placeholder={banco ? 'Banco Popular' : 'Caja chica recepción'} /></label>
          {banco ? <label className="ck-field"><span className="ck-lbl">Número de cuenta</span><input className="ck-input" maxLength={40} value={f.numero} onChange={(e) => p('numero', e.target.value)} /></label>
            : <label className="ck-field"><span className="ck-lbl">Monto del fondo</span><input className="ck-input" type="number" min={0} step="0.01" value={f.fondo} onChange={(e) => p('fondo', Number(e.target.value))} /></label>}
          {banco && <><label className="ck-field"><span className="ck-lbl">Tipo</span><select className="ck-select" value={f.tipo_cuenta} onChange={(e) => p('tipo_cuenta', e.target.value)}><option value="corriente">Corriente</option><option value="ahorros">Ahorros</option></select></label>
            <label className="ck-field"><span className="ck-lbl">Moneda</span><select className="ck-select" value={f.moneda} onChange={(e) => p('moneda', e.target.value)}><option>RD$</option><option>USD</option><option>EUR</option></select></label></>}
        </div>
        <label className="ck-field"><span className="ck-lbl">Cuenta contable</span><select className="ck-select" value={f.cuenta_contable_id} onChange={(e) => p('cuenta_contable_id', Number(e.target.value))}>
          <option value={0}>Sin cuenta (no se podrán hacer asientos)</option>{cat?.cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigo} · {c.nombre}</option>)}</select></label>
      </div>
    </Modal>
  );
}

export function ModalMov({ c, onCerrar }: { c: CuentaTes; onCerrar: (ok: boolean) => void }) {
  const cat = useCat(), tipos = c.tipo === 'caja' ? MOV_CAJA : MOV_BANCO;
  const [f, setF] = useState({ mov: tipos[0]![0], monto: '', fecha: hoy(), descripcion: '', referencia: '', concepto_id: 0, contrapartida_id: 0 }), [oc, setOc] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v })), sale = tipos.find(([k]) => k === f.mov)?.[2] === -1;
  const ir = enviarCon(() => api.mov({ tipo: c.tipo, id: c.id, ...f, monto: Number(f.monto) }), setOc, () => onCerrar(true));
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Registrar movimiento" subtitulo={`${c.nombre} · saldo ${api.dinero(c.saldo)}`} icono="arrow-left-right"
      onSubmit={(e) => { e.preventDefault(); void ir(); }} pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={!(Number(f.monto) > 0)} onClick={() => void ir()}>Registrar</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-field"><span className="ck-lbl">Movimiento</span><Alternar etiqueta="Tipo de movimiento" valor={f.mov} onCambiar={(v) => p('mov', v)} opciones={tipos.map(([v, e]) => ({ valor: v, etiqueta: e }))} className="ts-tipos" /></div>
        <div className="ck-grid">
          <label className="ck-field"><span className="ck-lbl">Monto {sale ? '(sale)' : '(entra)'}</span><input className="ck-input" type="number" min="0.01" step="0.01" autoFocus value={f.monto} onChange={(e) => p('monto', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" max={hoy()} value={f.fecha} onChange={(e) => p('fecha', e.target.value)} /></label>
          {c.tipo === 'banco' ? <label className="ck-field"><span className="ck-lbl">Referencia</span><input className="ck-input" maxLength={120} value={f.referencia} onChange={(e) => p('referencia', e.target.value)} placeholder="No. de transacción o cheque" /></label>
            : <label className="ck-field"><span className="ck-lbl">Concepto</span><select className="ck-select" value={f.concepto_id} onChange={(e) => p('concepto_id', Number(e.target.value))}><option value={0}>—</option>
              {cat?.conceptos.filter((x) => x.tipo === 'ambos' || x.tipo === (sale ? 'gasto' : 'ingreso')).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>}
          <label className="ck-field"><span className="ck-lbl">Descripción</span><input className="ck-input" maxLength={250} value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} /></label>
        </div>
        {cat && <Contra v={f.contrapartida_id} on={(n) => p('contrapartida_id', n)} opc={cat.cuentas} />}
      </div>
    </Modal>
  );
}

export function ModalTransferir({ cuentas, desde, onCerrar }: { cuentas: CuentaTes[]; desde?: CuentaTes; onCerrar: (ok: boolean) => void }) {
  const act = cuentas.filter((x) => x.estatus === 'activo'), k = (x: CuentaTes) => `${x.tipo}:${x.id}`;
  const [o, setO] = useState(desde ? k(desde) : act[0] ? k(act[0]) : ''), [d, setD] = useState(''), [monto, setMonto] = useState(''), [fecha, setFecha] = useState(hoy()), [nota, setNota] = useState(''), [oc, setOc] = useState(false);
  useEffect(() => { if (!d || d === o) setD(act.find((x) => k(x) !== o) ? k(act.find((x) => k(x) !== o)!) : ''); }, [o]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ot, oi] = o.split(':'), [dt, di] = d.split(':'), co = act.find((x) => k(x) === o);
  const ir = enviarCon(() => api.transferir({ origen_tipo: ot, origen_id: Number(oi), destino_tipo: dt, destino_id: Number(di), monto: Number(monto), fecha, descripcion: nota }), setOc, () => onCerrar(true));
  const sel = (v: string, on: (s: string) => void, l: string, quitar = '') => <label className="ck-field"><span className="ck-lbl">{l}</span><select className="ck-select" value={v} onChange={(e) => on(e.target.value)}>
    {act.filter((x) => k(x) !== quitar).map((x) => <option key={k(x)} value={k(x)}>{x.nombre} · {api.dinero(x.saldo)}</option>)}</select></label>;
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Transferir entre cuentas" icono="arrow-left-right" onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={!(Number(monto) > 0) || !d} onClick={() => void ir()}>Transferir</Boton></>}>
      <div className="ck-apilado"><div className="ck-grid">{sel(o, setO, 'Sale de')}{sel(d, setD, 'Entra a', o)}
        <label className="ck-field"><span className="ck-lbl">Monto</span><input className="ck-input" type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label></div>
        <label className="ck-field"><span className="ck-lbl">Nota</span><input className="ck-input" maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: reposición de la caja chica" /></label>
        {co?.tipo === 'caja' && Number(monto) > co.saldo && <p className="ck-hint vt-mal">La caja tiene {api.dinero(co.saldo)}: no alcanza.</p>}
        <p className="ck-hint">Si las dos cuentas tienen cuenta contable, se crea el asiento (Debe la que recibe · Haber la que entrega).</p>
      </div>
    </Modal>
  );
}

export function ModalContabilizar({ tipo, movId, onCerrar }: { tipo: TipoCuentaTes; movId: number; onCerrar: (ok: boolean) => void }) {
  const cat = useCat(), [v, setV] = useState(0), [oc, setOc] = useState(false);
  const ir = enviarCon(() => api.contabilizar(tipo, movId, v), setOc, () => onCerrar(true));
  return <Modal abierto onCerrar={() => onCerrar(false)} titulo="Contabilizar movimiento" icono="book-open" tamano="sm"
    pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={!v} onClick={() => void ir()}>Crear asiento</Boton></>}>
    {cat && <Contra v={v} on={setV} opc={cat.cuentas} />}</Modal>;
}
