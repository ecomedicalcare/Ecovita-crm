import { useState } from 'react';
import { ESTADO_COMPRA, FORMAS_PAGO_606, TIPOS_BIENES_606, TIPOS_RET_ISR, type FacturaCompra } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Detalle de una factura de proveedor: datos fiscales, desglose (servicios, bienes, ITBIS, retenciones, a pagar), sus
 * pagos y, con permiso, pagar (parcial o total desde caja o banco), anular un pago, editar o anular la factura.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const nombreDe = (l: [string, string][], k: string) => l.find(([x]) => x === k)?.[1] ?? '';

export function DetalleCompra({ id, onEditar, onCerrar }: { id: number | string; onEditar: (f: FacturaCompra) => void; onCerrar: () => void }) {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad');
  const { datos: d, error, recargar } = useConsulta(`/api/compras/ver?id=${id}`, () => api.ver(id));
  const cat = useConsulta('/api/compras/catalogo', api.catalogo, { activa: editar }).datos;
  const [pg, setPg] = useState<{ monto: string; fecha: string; origen: string; forma: string; referencia: string } | null>(null), [oc, setOc] = useState(false);
  const f = d?.factura;
  const abrirPago = () => f && setPg({ monto: String(f.saldo), fecha: hoy(), origen: cat?.origenes[0]?.valor ?? '', forma: '', referencia: '' });
  const pagar = async () => {
    if (!f || !pg) return;
    setOc(true);
    try { toast('ok', (await api.pagar({ id: f.id, ...pg, monto: Number(pg.monto.replace(/,/g, '')) || 0 })).mensaje); setPg(null); await recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const conMotivo = async (titulo: string, texto: string, boton: string, fn: (m: string) => Promise<{ mensaje: string }>) => {
    const x = await confirmar({ title: titulo, text: texto, icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: boton, confirmButtonColor: '#dc2626',
      inputValidator: (v: string) => (String(v ?? '').trim().length < 4 ? 'Escribe el motivo (mínimo 4 caracteres).' : undefined) });
    if (!x.isConfirmed) return false;
    try { toast('ok', (await fn(String(x.value))).mensaje); await recargar(); return true; } catch (e) { toast('error', (e as Error).message); return false; }
  };
  const fila = (t: string, v: number, cls = '') => (v ? <li className={cls}><span>{t}</span><b>{api.dinero(v)}</b></li> : null);
  const [et, tono] = f ? ESTADO_COMPRA[f.estado] : ['', ''];
  return (
    <Modal abierto onCerrar={onCerrar} icono="file-text" tamano="lg" titulo={f ? `Compra ${f.numero}` : 'Compra'}
      subtitulo={f ? <span className="cp-sub"><span className={`ck-tag ck-tag--${tono}`}>{et}</span>{f.asiento && <span>Asiento {f.asiento}</span>}</span> : undefined}
      pie={f && <>{editar && f.estado !== 'anulada' && <Boton variante="ghost" icono="ban" disabled={f.pagado > 0} title={f.pagado > 0 ? 'Anula primero los pagos' : undefined}
        onClick={() => void conMotivo(`¿Anular la compra ${f.numero}?`, 'Su asiento se revierte y sale del 606.', 'Anular compra', (m) => api.anular(f.id, m))}>Anular</Boton>}
        <span className="cp-pie">{editar && f.estado !== 'anulada' && <Boton variante="ghost" icono="pencil" onClick={() => onEditar(f)}>Editar</Boton>}
          {editar && f.saldo > 0 && f.estado !== 'anulada' && !pg && <Boton variante="primary" icono="banknote" onClick={abrirPago}>Registrar pago</Boton>}</span></>}>
      {error && !d ? <p className="vt-mal">{String(error)}</p> : !f ? <div className="eco-esqueleto"><i /><i /><i /></div> : <div className="ck-apilado">
        <div className="cp-cab">
          <div><small>Proveedor</small><b>{f.proveedor}</b>{f.rnc && <span>RNC {f.rnc}</span>}</div>
          <div><small>NCF</small><b>{f.ncf ? <span className="ck-code">{f.ncf}</span> : '—'}</b>{f.ncf_modificado && <span>Modifica {f.ncf_modificado}</span>}</div>
          <div><small>Fecha</small><b>{api.fd(f.fecha)}</b>{f.vence && <span className={f.vencida ? 'vt-mal' : ''}>Vence {api.fd(f.vence)}</span>}</div>
          <div><small>606</small><b>{f.tipo_bienes}</b><span>{nombreDe(TIPOS_BIENES_606, f.tipo_bienes)}</span></div>
        </div>
        <ul className="cp-desglose">
          {fila('Servicios', f.servicios)}{fila('Bienes', f.bienes)}{fila(`ITBIS${f.itbis_costo ? ' (al costo)' : ' (adelantable)'}`, f.itbis)}{fila('ISC', f.isc)}{fila('Otros impuestos', f.otros)}{fila('Propina legal', f.propina)}
          <li className="is-total"><span>Total facturado</span><b>{api.dinero(f.total)}</b></li>
          {fila(`Retención ITBIS ${f.ret_itbis_pct} %`, -f.itbis_retenido, 'is-ret')}{fila(`Retención ISR ${f.ret_isr_pct} %${f.isr_tipo ? ` · ${nombreDe(TIPOS_RET_ISR, f.isr_tipo)}` : ''}`, -f.isr_retenido, 'is-ret')}
          <li className="is-acc"><span>A pagar al proveedor</span><b>{api.dinero(f.a_pagar)}</b></li>
          {f.pagado > 0 && <li><span>Pagado</span><b>{api.dinero(f.pagado)}</b></li>}
          {f.estado !== 'anulada' && <li className="is-saldo"><span>Saldo</span><b>{api.dinero(f.saldo)}</b></li>}
        </ul>
        {pg && <section className="ck-card cp-pago" aria-label="Registrar pago">
          <h3 className="ts-h2"><Icono n="banknote" /> Registrar pago</h3>
          <div className="ck-grid ck-grid--4 ts-gform">
            <label className="ck-field"><span className="ck-lbl">Monto</span><input className="ck-input vt-num" inputMode="decimal" value={pg.monto} onChange={(e) => setPg({ ...pg, monto: e.target.value.replace(/[^\d.,]/g, '') })} /></label>
            <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" min={f.fecha} max={hoy()} value={pg.fecha} onChange={(e) => setPg({ ...pg, fecha: e.target.value })} /></label>
            <label className="ck-field ts-g2"><span className="ck-lbl">Sale de</span><select className="ck-select" value={pg.origen} onChange={(e) => setPg({ ...pg, origen: e.target.value })}>
              <option value="">Elige la caja o el banco…</option>{cat?.origenes.map((o) => <option key={o.valor} value={o.valor}>{o.nombre} · {api.dinero(o.saldo)}</option>)}</select></label>
            <label className="ck-field ts-g2"><span className="ck-lbl">Forma de pago (606)</span><select className="ck-select" value={pg.forma} onChange={(e) => setPg({ ...pg, forma: e.target.value })}>
              <option value="">Según la caja o el banco</option>{FORMAS_PAGO_606.filter(([k]) => !['04', '05', '06', '07'].includes(k)).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
            <label className="ck-field ts-g2"><span className="ck-lbl">Referencia</span><input className="ck-input" maxLength={120} placeholder="Cheque, transferencia…" value={pg.referencia} onChange={(e) => setPg({ ...pg, referencia: e.target.value })} /></label>
          </div>
          <div className="cp-pago__acc"><Boton variante="ghost" onClick={() => setPg(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={oc || !pg.origen} onClick={() => void pagar()}>Pagar</Boton></div>
        </section>}
        <section aria-label="Pagos"><h3 className="ts-h2"><Icono n="history" /> Pagos</h3>
          {!d.pagos.length ? <p className="ck-hint">Todavía no tiene pagos.</p> : <ul className="ts-pap">{d.pagos.map((x) => <li key={x.id} className={x.anulado ? 'cp-anulado' : ''}>
            <span><b>{api.dinero(x.monto)} · {api.fd(x.fecha)}</b><small>{x.origen_nombre}{x.referencia ? ` · ${x.referencia}` : ''}{x.asiento ? ` · ${x.asiento}` : ''}{x.por ? ` · ${x.por}` : ''}{x.anulado ? ' · Anulado' : ''}</small></span>
            {editar && !x.anulado && <BotonIcono icono="undo-2" tono="danger" etiqueta="Anular este pago" onClick={() => void conMotivo('¿Anular este pago?', `${api.dinero(x.monto)} vuelve a «${x.origen_nombre}» y su asiento se revierte.`, 'Anular pago', (m) => api.anularPago(x.id, m))} />}</li>)}</ul>}
        </section>
        {f.notas && <p className="ck-hint"><Icono n="sticky-note" /> {f.notas}</p>}
      </div>}
    </Modal>
  );
}
