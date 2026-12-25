import { useEffect, useState } from 'react';
import { MOV_BANCO, MOV_CAJA, type CuentaTes, type TipoCuentaTes } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoControl, CampoNumero, Fecha, Modal, Seleccion, toast } from '@/kit';
import { NOTA } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/** Formularios de Tesorería: cuenta (banco o caja chica), movimiento (con contrapartida opcional) y transferencia. */
/** Dos columnas desde la tableta. */
const DOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
function useCat() { return useConsulta('/api/tesoreria/catalogo', api.catalogo).datos; }
const enviarCon = (fn: () => Promise<{ mensaje: string }>, set: (b: boolean) => void, ok: () => void) => async () => {
  set(true); try { toast('ok', (await fn()).mensaje); ok(); } catch (e) { toast('error', (e as Error).message); } finally { set(false); }
};
function Contra({ v, on, opc }: { v: number; on: (n: number) => void; opc: api.Catalogo['cuentas'] }) {
  return <Seleccion etiqueta="Contrapartida (asiento contable)" valor={String(v || '')} onCambiar={(x) => on(Number(x) || 0)}
    opciones={[{ valor: '', etiqueta: 'Sin asiento por ahora' }, ...opc.map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} · ${c.nombre}` }))]} />;
}

export function ModalCuenta({ inicial, onCerrar }: { inicial: Partial<CuentaTes> & { tipo: TipoCuentaTes }; onCerrar: (ok: boolean) => void }) {
  const cat = useCat(), [f, setF] = useState({ tipo: inicial.tipo, id: inicial.id ?? 0, nombre: inicial.tipo === 'banco' ? inicial.detalle ?? '' : inicial.nombre ?? '', numero: inicial.numero ?? '',
    tipo_cuenta: inicial.tipo_cuenta || 'corriente', moneda: inicial.moneda || 'RD$', fondo: inicial.fondo ?? 0, cuenta_contable_id: inicial.cuenta_contable_id ?? 0 }), [oc, setOc] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v })), banco = f.tipo === 'banco';
  const ir = enviarCon(() => api.guardar({ ...f, cuenta_contable_id: f.cuenta_contable_id || null }), setOc, () => onCerrar(true));
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={f.id ? 'Editar cuenta' : banco ? 'Nueva cuenta de banco' : 'Nueva caja chica'} icono={banco ? 'landmark' : 'coins'}
      onSubmit={(e) => { e.preventDefault(); void ir(); }} pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} onClick={() => void ir()}>Guardar</Boton></>}>
      <Apilado>
        {!f.id && <CampoControl etiqueta="Es"><Alternar etiqueta="Tipo de cuenta" valor={f.tipo} onCambiar={(v) => p('tipo', v as TipoCuentaTes)}
          opciones={[{ valor: 'banco', etiqueta: 'Cuenta de banco', icono: 'landmark' }, { valor: 'caja', etiqueta: 'Caja chica', icono: 'coins' }]} /></CampoControl>}
        <div className={DOS}>
          <Campo etiqueta={banco ? 'Banco' : 'Nombre del fondo'} obligatorio maxLength={120} autoFocus value={f.nombre} onChange={(e) => p('nombre', e.target.value)} placeholder={banco ? 'Banco Popular' : 'Caja chica recepción'} />
          {banco ? <Campo etiqueta="Número de cuenta" obligatorio maxLength={40} inputMode="numeric" value={f.numero} onChange={(e) => p('numero', e.target.value)} />
            : <CampoNumero etiqueta="Monto del fondo" unidad="RD$" decimales min={0} valor={f.fondo} onCambiar={(v) => p('fondo', Number(v))} />}
          {banco && <><Seleccion etiqueta="Tipo" valor={f.tipo_cuenta} onCambiar={(v) => p('tipo_cuenta', v)} opciones={[{ valor: 'corriente', etiqueta: 'Corriente' }, { valor: 'ahorros', etiqueta: 'Ahorros' }]} />
            <Seleccion etiqueta="Moneda" valor={f.moneda} onCambiar={(v) => p('moneda', v)} opciones={['RD$', 'USD', 'EUR'].map((m) => ({ valor: m, etiqueta: m }))} /></>}
        </div>
        <Seleccion etiqueta="Cuenta contable" valor={String(f.cuenta_contable_id || '')} onCambiar={(v) => p('cuenta_contable_id', Number(v) || 0)}
          opciones={[{ valor: '', etiqueta: 'Sin cuenta (no se podrán hacer asientos)' }, ...(cat?.cuentas ?? []).map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} · ${c.nombre}` }))]} />
      </Apilado>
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
      <Apilado>
        <CampoControl etiqueta="Movimiento"><Alternar etiqueta="Tipo de movimiento" valor={f.mov} onCambiar={(v) => p('mov', v)} opciones={tipos.map(([v, e]) => ({ valor: v, etiqueta: e }))} className="flex-wrap" /></CampoControl>
        <div className={DOS}>
          <CampoNumero etiqueta={`Monto ${sale ? '(sale)' : '(entra)'}`} unidad="RD$" decimales min={0.01} obligatorio autoFocus valor={f.monto} onCambiar={(v) => p('monto', v)} />
          <Fecha etiqueta="Fecha" max={hoy()} valor={f.fecha} onCambiar={(v) => p('fecha', v)} />
          {c.tipo === 'banco' ? <Campo etiqueta="Referencia" maxLength={120} value={f.referencia} onChange={(e) => p('referencia', e.target.value)} placeholder="No. de transacción o cheque" />
            : <Seleccion etiqueta="Concepto" valor={String(f.concepto_id || '')} onCambiar={(v) => p('concepto_id', Number(v) || 0)}
              opciones={[{ valor: '', etiqueta: '—' }, ...(cat?.conceptos ?? []).filter((x) => x.tipo === 'ambos' || x.tipo === (sale ? 'gasto' : 'ingreso')).map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />}
          <Campo etiqueta="Descripción" maxLength={250} value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} />
        </div>
        {cat && <Contra v={f.contrapartida_id} on={(n) => p('contrapartida_id', n)} opc={cat.cuentas} />}
      </Apilado>
    </Modal>
  );
}

export function ModalTransferir({ cuentas, desde, onCerrar }: { cuentas: CuentaTes[]; desde?: CuentaTes; onCerrar: (ok: boolean) => void }) {
  const act = cuentas.filter((x) => x.estatus === 'activo'), k = (x: CuentaTes) => `${x.tipo}:${x.id}`;
  const [o, setO] = useState(desde ? k(desde) : act[0] ? k(act[0]) : ''), [d, setD] = useState(''), [monto, setMonto] = useState(''), [fecha, setFecha] = useState(hoy()), [nota, setNota] = useState(''), [oc, setOc] = useState(false);
  useEffect(() => { if (!d || d === o) setD(act.find((x) => k(x) !== o) ? k(act.find((x) => k(x) !== o)!) : ''); }, [o]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ot, oi] = o.split(':'), [dt, di] = d.split(':'), co = act.find((x) => k(x) === o);
  const ir = enviarCon(() => api.transferir({ origen_tipo: ot, origen_id: Number(oi), destino_tipo: dt, destino_id: Number(di), monto: Number(monto), fecha, descripcion: nota }), setOc, () => onCerrar(true));
  const sel = (v: string, on: (s: string) => void, l: string, quitar = '') => <Seleccion etiqueta={l} valor={v} onCambiar={on}
    opciones={act.filter((x) => k(x) !== quitar).map((x) => ({ valor: k(x), etiqueta: `${x.nombre} · ${api.dinero(x.saldo)}` }))} />;
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Transferir entre cuentas" icono="arrow-left-right" onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={!(Number(monto) > 0) || !d} onClick={() => void ir()}>Transferir</Boton></>}>
      <Apilado><div className={DOS}>{sel(o, setO, 'Sale de')}{sel(d, setD, 'Entra a', o)}
        <CampoNumero etiqueta="Monto" unidad="RD$" decimales min={0.01} obligatorio valor={monto} onCambiar={setMonto}
          error={co?.tipo === 'caja' && Number(monto) > co.saldo ? `La caja tiene ${api.dinero(co.saldo)}: no alcanza.` : null} />
        <Fecha etiqueta="Fecha" max={hoy()} valor={fecha} onCambiar={setFecha} /></div>
        <Campo etiqueta="Nota" maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: reposición de la caja chica" />
        <p className={NOTA}>Si las dos cuentas tienen cuenta contable, se crea el asiento (Debe la que recibe · Haber la que entrega).</p>
      </Apilado>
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
