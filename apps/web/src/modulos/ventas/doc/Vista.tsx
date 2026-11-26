import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { estadoVenta, METODOS_COBRO, type DocVenta } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import * as api from '../api';
import { ModalAnular } from './ModalAnular';
import { ModalCobro } from './ModalCobro';
import { ModalEnviar } from './ModalEnviar';
import { Resumen } from './Resumen';
import { VistaVivo } from './VistaVivo';
import { EcfEstado } from './EcfEstado';
import '../ecf.css';

/**
 * Vista de un documento emitido: cliente, comprobante, líneas, cobros y lo que se puede hacer según su estado (cobrar,
 * anular un cobro, anular, convertir una cotización, editarla), el PDF y el envío por correo o WhatsApp (fin-4b); con e-CF, su estado en la DGII (fin-5c1).
 */
const fd = (f: string) => new Date(f.length > 10 ? f : `${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

export function Vista({ d, recargar }: { d: DocVenta; recargar: () => void }) {
  const { puede } = useAuth(), ir = useNavigate(), [modal, setModal] = useState<'' | 'cobro' | 'anular' | 'enviar'>(''), [oc, setOc] = useState(false);
  const cot = d.tipo === 'cotizacion', cobrable = !cot && ['emitida', 'parcial', 'vencida'].includes(d.estado), vivos = d.cobros.filter((c) => !c.anulado).length;
  const cerrar = (ok: boolean) => { setModal(''); if (ok) recargar(); };
  const convertir = async () => {
    setOc(true);
    try { const r = await api.convertir(d.id); toast('ok', r.mensaje); ir(`/ventas/${r.id}`); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOc(false); }
  };
  const anularCobro = async (cid: number, num: string) => {
    const r = await confirmar({ title: `¿Anular el cobro ${num}?`, text: 'El monto vuelve al saldo de la factura.', input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Anular cobro',
      inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo (al menos 5 letras).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await api.anularCobro(cid, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); }
  };
  const [et, tono] = estadoVenta(d.tipo, d.estado);
  return (
    <div className="vt-doc">
      <div className="vt-doc__main">
        {d.estado === 'anulada' && <p className="vt-anulada"><b>Anulada.</b> {d.motivo_anulacion}</p>}
        <section className="ck-card ck-sec vt-sec vt-cab" aria-label="Comprobante">
          <span className={`ck-tag${tono ? ` ck-tag--${tono}` : ''}`}>{et}</span>
          {!cot && <div className="vt-cab__ncf"><small>NCF {d.ncf_tipo}</small><b className="ck-code">{d.ncf || '—'}</b></div>}
          <div className="vt-cab__ncf"><small>Fecha</small><b>{fd(d.fecha)}</b></div>
          {d.vence && <div className="vt-cab__ncf"><small>{cot ? 'Válida hasta' : 'Vence'}</small><b className={d.estado === 'vencida' ? 'vt-mal' : ''}>{fd(d.vence)}</b></div>}
          {d.documento_origen && <div className="vt-cab__ncf"><small>De la cotización</small><b>{d.documento_origen}</b></div>}
          {d.por && <div className="vt-cab__ncf"><small>{cot ? 'Preparó' : 'Emitió'}</small><b>{d.por}</b></div>}
        </section>
        <section className="ck-card ck-sec vt-sec" aria-label="Cliente">
          <h2><Icono n="user-round" /> Cliente</h2>
          <div className="vt-cli"><span className="vt-cli__av"><Icono n={d.paciente_id ? 'heart-pulse' : d.contacto_id ? 'building-2' : 'user-round'} /></span>
            <div className="vt-cli__t"><b>{d.cliente_nombre}</b><small>{[d.cliente_rnc && `RNC/cédula ${d.cliente_rnc}`, d.cliente_correo, d.cliente_telefono].filter(Boolean).join(' · ') || 'Sin datos fiscales'}</small></div></div>
        </section>
        <section className="ck-card ck-sec vt-sec" aria-label="Detalle">
          <h2><Icono n="list" /> Detalle</h2>
          <div className="vt-tabla" role="table">
            <div className="vt-fila is-cab" role="row"><span>Descripción</span><span>Cant.</span><span>Precio</span><span>Total</span></div>
            {d.lineas.map((l, i) => <div key={i} className="vt-fila" role="row"><span>{l.descripcion}<small>{[l.descuento_pct ? `Descuento ${l.descuento_pct}%` : '', l.impuesto_tasa ? `ITBIS ${l.impuesto_tasa}%` : 'Exento'].filter(Boolean).join(' · ')}</small></span>
              <span>{l.cantidad}</span><span>{api.dinero(l.precio, d.moneda)}</span><span>{api.dinero(l.total, d.moneda)}</span></div>)}
          </div>
          {d.notas && <p className="ck-hint">{d.notas}</p>}
        </section>
        {!cot && d.estado !== 'borrador' && <section className="ck-card ck-sec vt-sec" aria-label="Cobros">
          <h2><Icono n="hand-coins" /> Cobros</h2>
          {!d.cobros.length ? <p className="ck-hint">Todavía no tiene cobros.</p> : d.cobros.map((c) => {
            const m = METODOS_COBRO.find(([k]) => k === c.metodo);
            return <div key={c.id} className={`vt-cobro${c.anulado ? ' is-off' : ''}`}><span className="vt-cli__av"><Icono n={m?.[2] ?? 'wallet'} /></span>
              <div className="vt-cobro__t"><b className="vt-num">{api.dinero(c.monto, d.moneda)}</b><small>{[c.numero, m?.[1], c.referencia, fd(c.fecha), c.por, c.anulado ? 'Anulado' : ''].filter(Boolean).join(' · ')}</small></div>
 <BotonIcono icono="printer" etiqueta={`Imprimir el recibo ${c.numero}`} onClick={() => void api.imprimirTicket(d.id, c.id)} />
              {!c.anulado && puede('puede_anular_facturas') && <BotonIcono icono="undo-2" tono="danger" etiqueta={`Anular el cobro ${c.numero}`} onClick={() => anularCobro(c.id, c.numero)} />}</div>;
          })}
        </section>}
        {d.ecf && <EcfEstado docId={d.id} e={d.ecf} recargar={recargar} />}
      </div>
      <div className="vt-lateral">
      <Resumen t={d.totales} moneda={d.moneda} titulo={cot ? 'Cotización' : 'Factura'} extra={!cot && d.estado !== 'anulada' && <><dt>Cobrado</dt><dd>{api.dinero(d.pagado, d.moneda)}</dd>
        <dt><b>Saldo</b></dt><dd><b className={d.saldo > 0 ? 'vt-mal' : ''}>{api.dinero(d.saldo, d.moneda)}</b></dd></>}>
        {cobrable && puede('puede_crear_facturas') && <Boton variante="primary" icono="hand-coins" onClick={() => setModal('cobro')}>Cobrar</Boton>}
        {cot && !['aceptada', 'anulada'].includes(d.estado) && puede('puede_crear_facturas') && <>
          <Boton variante="primary" icono="receipt-text" ocupado={oc} onClick={convertir}>Convertir en factura</Boton>
          <Link className="ck-btn ck-btn--ghost" to={`/ventas/${d.id}?editar=1`}><Icono n="pencil" /> Editar</Link></>}
        {d.estado !== 'anulada' && d.estado !== 'aceptada' && puede('puede_anular_facturas') && <Boton variante="danger-ghost" icono="ban" disabled={vivos > 0}
          title={vivos ? 'Anula primero los cobros' : undefined} onClick={() => setModal('anular')}>Anular</Boton>}
        {d.estado !== 'borrador' && <div className="vt-dos">
          <Boton variante="ghost" icono="file-text" onClick={() => void api.abrirPdf(d.id)}>PDF</Boton>
          <Boton variante="ghost" icono="printer" onClick={() => void api.imprimirTicket(d.id)}>Ticket</Boton>
          {d.estado !== 'anulada' && <Boton variante="ghost" icono="send" onClick={() => setModal('enviar')}>Enviar</Boton>}</div>}
      </Resumen>
      <VistaVivo doc={d} />
      </div>
      {modal === 'cobro' && <ModalCobro id={d.id} saldo={d.saldo} moneda={d.moneda} onCerrar={cerrar} />}
      {modal === 'enviar' && <ModalEnviar d={d} onCerrar={cerrar} />}
      {modal === 'anular' && <ModalAnular id={d.id} numero={d.numero} ncf={d.ncf} onCerrar={cerrar} />}
    </div>
  );
}
