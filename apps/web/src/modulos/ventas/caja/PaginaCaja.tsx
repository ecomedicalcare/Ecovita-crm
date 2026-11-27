import { useState } from 'react';
import { Link } from 'react-router-dom';
import { METODOS_COBRO } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { imprimirCierreCaja } from './ticketCierre';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { ModalCierre } from './ModalCierre';
import { Pendientes } from './Pendientes';
import '../ventas.css';
import './caja.css';

/**
 * Ventas › Caja (fin-4c): abrir el turno con el fondo, ver en vivo lo cobrado por método y los cobros del turno,
 * cerrar con el arqueo (billetes y monedas) y el historial de turnos cerrados; quien puede anular facturas los reabre.
 */
const fh = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });

export default function PaginaCaja() {
  const { puede } = useAuth(), { datos: d, recargar } = useConsulta(api.claveCaja, api.caja, { mantener: true, cadaMs: 30_000 });
  const [cajaF, setCajaF] = useState(0), [fondo, setFondo] = useState(''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false), [cerrar, setCerrar] = useState(false);
  const [contar, setContar] = useState<{ id: number; numero: string; fondo: number } | null>(null);
  const abrir = async () => { setOc(true); try { toast('ok', (await api.abrirCaja(Number(fondo || d?.ajustes.fondo_sugerido || 0), notas, cajaF || (d?.cajas?.length === 1 ? d.cajas[0]!.id : null))).mensaje); setNotas(''); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const reabrir = async (id: number, n: string) => {
    const r = await confirmar({ title: `¿Reabrir la caja ${n}?`, input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Reabrir', inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo.' : null) });
    if (r.isConfirmed) try { toast('ok', (await api.reabrirCaja(id, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const c = d?.mia, opera = puede('puede_crear_facturas');
  return (
    <div className="ck-page vt-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="banknote" /></span> Caja</h1>
          <p className="ck-sub">{c ? `Turno ${c.numero}${c.caja ? ` · ${c.caja}` : ''} abierto desde ${fh(c.abierta_en)}` : 'Abre tu turno para cobrar y ciérralo con el arqueo del efectivo.'}</p></div>
        <div className="ck-actions"><Link className="ck-btn ck-btn--ghost" to="/ventas"><Icono n="arrow-left" /> Ventas</Link>
          {c && opera && <Boton variante="primary" icono="lock" onClick={() => setCerrar(true)}>Cerrar turno</Boton>}</div>
      </header>
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
        {!c ? <section className="ck-card ck-sec vt-sec cj-abrir" aria-label="Abrir turno">
          <h2><Icono n="lock-open" /> Abrir turno de caja</h2>
          {d.ajustes.obligatoria && <p className="ck-hint">En esta clínica hay que abrir caja para poder cobrar.</p>}
          <div className="cj-abrir__f">
            {(d.cajas?.length ?? 0) > 1 && <label className="ck-field"><span className="ck-lbl">Caja física</span><select className="ck-select" value={cajaF} onChange={(e) => setCajaF(Number(e.target.value))}>
              <option value={0}>Elegir la caja…</option>{d.cajas!.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}</select></label>}
            <label className="ck-field"><span className="ck-lbl">Fondo inicial (efectivo)</span><input className="ck-input vt-num" type="number" min={0} step="0.01" value={fondo} placeholder={String(d.ajustes.fondo_sugerido || 0)} onChange={(e) => setFondo(e.target.value)} /></label>
            <label className="ck-field"><span className="ck-lbl">Notas (opcional)</span><input className="ck-input" maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} /></label>
            {opera && <Boton variante="primary" icono="lock-open" ocupado={oc} disabled={oc} onClick={() => void abrir()}>Abrir caja</Boton>}
          </div>
        </section> : <>
          <section className="ck-sec vt-pulso cj-pulso" aria-label="Turno en curso">
            {([['wallet', 'Fondo inicial', c.fondo], ['banknote', 'Efectivo cobrado', c.vivo.efectivo], ['credit-card', 'Tarjeta', c.vivo.tarjeta], ['landmark', 'Transferencia y cheque', c.vivo.transferencia + c.vivo.cheque],
              ['shield-plus', 'Seguro y otros', c.vivo.seguro + c.vivo.otro], ['archive', 'Esperado en caja', c.esperado]] as const).map(([ic, t, n], i) => (
              <div key={t} className={`ck-card vt-kpi${i === 5 ? ' cj-esperado' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{api.dinero(n)}</b><em>{i === 5 ? 'fondo + efectivo' : i === 1 ? `${c.vivo.cobros} cobro${c.vivo.cobros === 1 ? '' : 's'} en total${c.vivo.devoluciones ? ` · −${api.dinero(c.vivo.devoluciones)} devuelto` : ''}` : ''}</em></div>))}
          </section>
          <section className="ck-card ck-sec vt-sec" aria-label="Cobros del turno">
            <h2><Icono n="list" /> Cobros del turno <span className="ck-tag">{api.dinero(c.vivo.total)}</span></h2>
            {!c.cobros.length ? <p className="ck-hint">Todavía no hay cobros en este turno: cobra desde cada factura.</p> : c.cobros.map((x) => {
              const m = METODOS_COBRO.find(([k]) => k === x.metodo);
              return <Link key={x.id} to={x.id < 0 ? `/agenda?cita=${x.numero.replace('AGENDA-', '')}` : `/ventas/${x.documento_id}`} className={`vt-cobro cj-cobro${x.anulado && !x.devolucion ? ' is-off' : ''}`}><span className="vt-cli__av"><Icono n={m?.[2] ?? 'wallet'} /></span>
                <span className="vt-cobro__t"><b className="vt-num">{x.devolucion ? '−' : ''}{api.dinero(x.monto)}</b><small>{[x.numero, m?.[1], x.documento, x.cliente, new Date(x.fecha).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }), x.devolucion ? 'Devolución (cobro de un turno cerrado)' : x.anulado ? 'Anulado' : ''].filter(Boolean).join(' · ')}</small></span></Link>;
            })}
          </section>
        </>}
        <Pendientes d={d} contar={setContar} recargar={recargar} />
        <section className="ck-card ck-lista" aria-label="Turnos cerrados">
          <div className="cj-hist__t"><Icono n="history" /> Turnos cerrados</div>
          {!d.historial.length ? <div className="ck-empty"><div className="ck-empty__t">Sin turnos cerrados todavía</div></div>
            : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cj-filas" role="table" aria-label="Turnos cerrados">
              <div className="ck-fila is-cab" role="row"><span role="columnheader">Turno</span><span role="columnheader">Cobrado</span><span role="columnheader">Efectivo esperado / contado</span><span role="columnheader">Diferencia</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
              {d.historial.map((h) => <div key={h.id} className="ck-fila" role="row">
                <div className="ck-fila__t"><b>{h.numero}</b><small>{h.usuario} · {fh(h.abierta_en)} → {h.cerrada_en ? fh(h.cerrada_en) : ''}{h.caja ? ` · ${h.caja}` : ''}{h.recibido_por ? ` · recibió ${h.recibido_por}` : ''}{h.reabierta ? ' · reabierta' : ''}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Cobrado</span><b className="vt-num">{api.dinero(h.totales?.total ?? 0)}</b><small>{h.totales?.cobros ?? 0} cobros</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Efectivo</span><b className="vt-num">{api.dinero(h.esperado_efectivo ?? 0)} / {api.dinero(h.contado_efectivo ?? 0)}</b>{h.notas_cierre && <small>{h.notas_cierre}</small>}</div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Diferencia</span><span className={`ck-tag ${!h.diferencia ? 'ck-tag--ok' : Math.abs(h.diferencia) > d.ajustes.tolerada ? 'ck-tag--danger' : 'ck-tag--warn'}`}>{!h.diferencia ? 'Cuadró' : `${h.diferencia > 0 ? '+' : '−'}${api.dinero(Math.abs(h.diferencia))}`}</span></div>
                <div className="ck-fila__acts"><BotonIcono icono="printer" etiqueta={`Imprimir el cierre ${h.numero}`} onClick={() => void imprimirCierreCaja(h)} />{d.puede_reabrir && <Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void reabrir(h.id, h.numero)}>Reabrir</Boton>}</div>
              </div>)}
            </div></div>}
        </section>
      </>}
      {cerrar && c && d && <ModalCierre c={c} ajustes={d.ajustes} onCerrar={(ok) => { setCerrar(false); if (ok) recargar(); }} />}
      {contar && d && <ModalCierre c={contar} ajeno ajustes={d.ajustes} onCerrar={(ok) => { setContar(null); if (ok) recargar(); }} />}
    </div>
  );
}
