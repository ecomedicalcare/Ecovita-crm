import { useEffect, useRef, useState } from 'react';
import { GX_CAPA, GX_METODOS, ncfGastoValido, type GxClasificacion, type GxLectura, type GxResumen, type GxVia } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor, Modal, toast } from '@/kit';
import * as api from './api';

/**
 * «Confirma el gasto» (hoja del CRM): total grande con la miniatura del comprobante, concepto en chips (el sugerido marcado
 * con su «por qué»), pagado / por pagar, de qué caja o banco salió, cuenta contable si el concepto no tiene, proveedor y
 * fecha; RNC, NCF, ITBIS, centro y nota en «Datos fiscales». Al cambiar el proveedor se vuelve a clasificar.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
interface Props { r: GxResumen; lectura: GxLectura; via: GxVia; miniatura: string | null; onOtraFoto?: () => void; onCerrar: (guardado: { numero: string; mensaje: string } | null) => void }

export function HojaGasto({ r, lectura, via, miniatura, onOtraFoto, onCerrar }: Props) {
  const d = lectura.datos, c0 = lectura.clasificacion;
  const [f, setF] = useState({ total: d?.total ? String(d.total) : '', concepto_id: c0?.concepto_id || 0, estado: d?.pendiente ? 'pendiente' : 'pagado', origen: lectura.origen_sugerido ?? '',
    cuenta_id: c0?.cuenta_id || 0, centro_costo_id: c0?.centro_costo_id || 0, proveedor: d?.proveedor ?? '', fecha: d?.fecha ?? hoy(), rnc: d?.rnc ?? '', ncf: d?.ncf ?? '',
    itbis: d?.itbis ? String(d.itbis) : '', descripcion: d?.descripcion ?? '', metodo_pago: d?.metodo_pago ?? 'desconocido' });
  const [cl, setCl] = useState<GxClasificacion | null>(c0), [dup, setDup] = useState(false), [oc, setOc] = useState(false);
  const [mas, setMas] = useState(Boolean(d?.ncf || d?.rnc || d?.itbis)), totalRef = useRef<HTMLInputElement>(null), provAntes = useRef(f.proveedor);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => { if (!d?.total) totalRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const total = Number(String(f.total).replace(/,/g, '')) || 0, itbis = Number(String(f.itbis).replace(/,/g, '')) || 0;
  const ncfMal = !!f.ncf && !ncfGastoValido(f.ncf), rncMal = !!f.rnc && ![9, 11].includes(f.rnc.replace(/\D/g, '').length);
  const concepto = r.conceptos.find((c) => c.id === f.concepto_id), pideCuenta = Boolean(concepto) && !concepto!.cuenta_id && !r.cuenta_general;
  const reclasificar = async () => {
    if (f.proveedor.trim() === provAntes.current.trim()) return;
    provAntes.current = f.proveedor;
    try { const x = (await api.clasificar(f.proveedor, f.rnc, f.descripcion)).clasificacion; if (x.concepto_id) { setCl(x); setF((y) => ({ ...y, concepto_id: x.concepto_id, cuenta_id: x.cuenta_id || y.cuenta_id, centro_costo_id: x.centro_costo_id || y.centro_costo_id })); } } catch { /* sigue con lo elegido */ }
  };
  const ir = async () => {
    if (!(total > 0)) { toast('warn', 'Escribe el total del gasto.'); totalRef.current?.focus(); return; }
    if (f.estado === 'pagado' && !f.origen) { toast('warn', 'Elige de dónde salió el dinero.'); return; }
    setOc(true);
    try {
      const x = await api.guardar({ ...f, total, itbis, via, token: lectura.token, capa: cl?.capa ?? null, confirmar_duplicado: dup });
      onCerrar({ numero: x.numero, mensaje: x.mensaje });
    } catch (e) {
      const x = e as Error & { codigo?: string };
      if (x.codigo === 'duplicado') { setMas(true); toast('warn', `${x.message} Marca «Guardar aunque el NCF se repita» si de verdad es otro.`); } else toast('error', x.message);
    } finally { setOc(false); }
  };
  const motivo = cl && cl.concepto_id === f.concepto_id && cl.capa !== 'ninguna' ? cl : null;
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo="Confirma el gasto" icono="zap" tamano="lg"
      subtitulo={motivo ? <span className="gx-motivo"><Icono n="sparkles" /> {GX_CAPA[motivo.capa]} · {motivo.motivo}</span> : lectura.fuente === 'ia' ? 'Leído con IA: revisa los montos antes de guardar.' : 'Revisa los datos y guarda.'}
      onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<>{onOtraFoto && <Boton variante="ghost" icono="camera" onClick={onOtraFoto}>Otra foto</Boton>}<span className="gx-pie"><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={oc} disabled={oc || ncfMal || rncMal} onClick={() => void ir()}>Guardar gasto</Boton></span></>}>
      <div className="ck-apilado">
        {(lectura.aviso || lectura.duplicado) && <div className="gx-aviso" role="status"><Icono n="triangle-alert" /><span>{[lectura.aviso, lectura.duplicado].filter(Boolean).join(' ')}</span></div>}
        <div className="gx-total-fila">
          {miniatura && <button type="button" className="gx-thumb" aria-label="Ver la foto completa" onClick={() => window.open(miniatura, '_blank', 'noopener')}><img src={miniatura} alt="Comprobante" /></button>}
          <label className="gx-total"><span className="ck-lbl">Total pagado</span>
            <span className="gx-total__in"><b>RD$</b><input ref={totalRef} inputMode="decimal" placeholder="0.00" aria-label="Total del gasto" value={f.total} onChange={(e) => p('total', e.target.value.replace(/[^\d.,]/g, ''))} /></span></label>
        </div>
        <div className="ck-field"><span className="ck-lbl">Concepto</span>
          <div className="ck-chips gx-chips" role="radiogroup" aria-label="Concepto">
            {r.conceptos.slice(0, 14).map((c) => <button key={c.id} type="button" role="radio" aria-checked={f.concepto_id === c.id} className={`ck-chip${f.concepto_id === c.id ? ' is-active' : ''}`} onClick={() => p('concepto_id', c.id)}>{c.nombre}</button>)}
            {r.conceptos.length > 14 && <select className="ck-select gx-mas-con" aria-label="Otro concepto" value={r.conceptos.slice(0, 14).some((c) => c.id === f.concepto_id) ? 0 : f.concepto_id} onChange={(e) => p('concepto_id', Number(e.target.value))}>
              <option value={0}>Otro…</option>{r.conceptos.slice(14).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>}
            {!r.conceptos.length && <small className="ck-hint">No hay conceptos de gasto: créalos en Contabilidad.</small>}
          </div></div>
        <div className="ck-field"><span className="ck-lbl">¿Ya se pagó?</span>
          <Alternar etiqueta="Estado del gasto" valor={f.estado} onCambiar={(v) => p('estado', v)} opciones={[{ valor: 'pagado', etiqueta: 'Pagado', icono: 'circle-check' }, { valor: 'pendiente', etiqueta: 'Por pagar', icono: 'clock' }]} /></div>
        {f.estado === 'pagado' && <div className="ck-field"><span className="ck-lbl">Salió de</span>
          <div className="ck-chips gx-chips" role="radiogroup" aria-label="Caja o banco">
            {r.origenes.map((o) => { const falta = o.tipo === 'caja' && o.saldo + 0.004 < total; return (
              <button key={o.valor} type="button" role="radio" aria-checked={f.origen === o.valor} className={`ck-chip${f.origen === o.valor ? ' is-active' : ''}`} onClick={() => p('origen', o.valor)} title={falta ? 'El saldo de esta caja no alcanza' : undefined}>
                <Icono n={o.tipo === 'caja' ? 'wallet' : 'landmark'} /> {o.nombre} <b className={falta ? 'gx-falta' : ''}>{api.dinero(o.saldo)}</b></button>); })}
            {!r.origenes.length && <small className="ck-hint">No hay cajas ni bancos activos: créalos en Tesorería.</small>}
          </div>
          <div className="ck-chips gx-metodos" role="radiogroup" aria-label="Cómo se pagó">{GX_METODOS.map(([v, t, ic]) => <button key={v} type="button" role="radio" aria-checked={f.metodo_pago === v} className={`ck-chip${f.metodo_pago === v ? ' is-active' : ''}`} onClick={() => p('metodo_pago', f.metodo_pago === v ? 'desconocido' : v)}><Icono n={ic} /> {t}</button>)}</div>
          <small className="ck-hint">Se descuenta de esa caja o cuenta y se crea el asiento contable.</small></div>}
        {pideCuenta && <label className="ck-field"><span className="ck-lbl">Cuenta contable</span><select className="ck-select" value={f.cuenta_id} onChange={(e) => p('cuenta_id', Number(e.target.value))}>
          <option value={0}>Elegir…</option>{r.cuentas.map((x) => <option key={x.id} value={x.id}>{x.lbl}</option>)}</select>
          <small className="ck-hint">Este concepto no tiene cuenta. Puedes ponérsela en Contabilidad, o una general en Configuraciones.</small></label>}
        <div className="ck-grid gx-2col">
          <label className="ck-field"><span className="ck-lbl">Proveedor</span><input className="ck-input" maxLength={100} placeholder="¿A quién se le pagó?" value={f.proveedor} onChange={(e) => p('proveedor', e.target.value)} onBlur={() => void reclasificar()} /></label>
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" max={hoy()} value={f.fecha} onChange={(e) => p('fecha', e.target.value)} /></label>
        </div>
        <details className="gx-masdatos" open={mas} onToggle={(e) => setMas((e.target as HTMLDetailsElement).open)}>
          <summary><Icono n="receipt-text" /> Datos fiscales y nota {f.ncf && <span className="ck-code">{f.ncf}</span>}</summary>
          <div className="ck-grid gx-2col">
            <label className="ck-field"><span className="ck-lbl">RNC / cédula</span><input className="ck-input" inputMode="numeric" maxLength={13} placeholder="9 u 11 dígitos" value={f.rnc} onChange={(e) => p('rnc', e.target.value)} />{rncMal && <small className="vt-mal">9 u 11 dígitos</small>}</label>
            <label className="ck-field"><span className="ck-lbl">NCF / e-CF</span><input className="ck-input" maxLength={13} placeholder="B0100000000" value={f.ncf} onChange={(e) => p('ncf', e.target.value.replace(/\s+/g, '').toUpperCase())} />{ncfMal && <small className="vt-mal">B + 10 dígitos o E + 12</small>}</label>
            <label className="ck-field"><span className="ck-lbl">ITBIS incluido</span><input className="ck-input" inputMode="decimal" placeholder="0.00" value={f.itbis} onChange={(e) => p('itbis', e.target.value.replace(/[^\d.,]/g, ''))} /></label>
            <label className="ck-field"><span className="ck-lbl">Centro de costo</span><select className="ck-select" value={f.centro_costo_id} onChange={(e) => p('centro_costo_id', Number(e.target.value))}>
              <option value={0}>—</option>{r.centros.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
          </div>
          <label className="ck-field"><span className="ck-lbl">Nota</span><input className="ck-input" maxLength={250} placeholder="Opcional" value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} /></label>
          <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
        </details>
      </div>
    </Modal>
  );
}
