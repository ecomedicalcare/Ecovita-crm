import { useState } from 'react';
import { ESTADO_COMPRA, FORMAS_PAGO_606, TIPOS_BIENES_606, TIPOS_RET_ISR, type FacturaCompra } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Campo, Cargando, Codigo, Fecha, Icono, Modal, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { ACCIONES, ANCHO, DATO, DATOS, DESGLOSE, MAL, NOTA, REJILLA, RENGLON, RENGLONES, SUB, TITULO, tono } from '../tesoreria/clases';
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
  const [et, tn] = f ? ESTADO_COMPRA[f.estado] : ['', ''];
  return (
    <Modal abierto onCerrar={onCerrar} icono="file-text" tamano="lg" titulo={f ? `Compra ${f.numero}` : 'Compra'}
      subtitulo={f ? <span className="inline-flex flex-wrap items-center gap-2"><Insignia tono={tono(tn)}>{et}</Insignia>{f.asiento && <span>Asiento {f.asiento}</span>}</span> : undefined}
      pie={f && <>{editar && f.estado !== 'anulada' && <Boton variante="ghost" icono="ban" disabled={f.pagado > 0} title={f.pagado > 0 ? 'Anula primero los pagos' : undefined}
        onClick={() => void conMotivo(`¿Anular la compra ${f.numero}?`, 'Su asiento se revierte y sale del 606.', 'Anular compra', (m) => api.anular(f.id, m))}>Anular</Boton>}
        <span className={ACCIONES}>{editar && f.estado !== 'anulada' && <Boton variante="ghost" icono="pencil" onClick={() => onEditar(f)}>Editar</Boton>}
          {editar && f.saldo > 0 && f.estado !== 'anulada' && !pg && <Boton variante="primary" icono="banknote" onClick={abrirPago}>Registrar pago</Boton>}</span></>}>
      {error && !d ? <p className={MAL}>{String(error)}</p> : !f ? <Cargando /> : <Apilado>
        <div className={DATOS}>
          <div className={DATO}><small>Proveedor</small><b>{f.proveedor}</b>{f.rnc && <span>RNC {f.rnc}</span>}</div>
          <div className={DATO}><small>NCF</small><b>{f.ncf ? <Codigo>{f.ncf}</Codigo> : '—'}</b>{f.ncf_modificado && <span>Modifica {f.ncf_modificado}</span>}</div>
          <div className={DATO}><small>Fecha</small><b>{api.fd(f.fecha)}</b>{f.vence && <span className={cn(f.vencida && 'text-destructive-texto')}>Vence {api.fd(f.vence)}</span>}</div>
          <div className={DATO}><small>606</small><b>{f.tipo_bienes}</b><span>{nombreDe(TIPOS_BIENES_606, f.tipo_bienes)}</span></div>
        </div>
        <ul className={DESGLOSE}>
          {fila('Servicios', f.servicios)}{fila('Bienes', f.bienes)}{fila(`ITBIS${f.itbis_costo ? ' (al costo)' : ' (adelantable)'}`, f.itbis)}{fila('ISC', f.isc)}{fila('Otros impuestos', f.otros)}{fila('Propina legal', f.propina)}
          <li className="mt-2 border-t border-border pt-2 font-bold"><span>Total facturado</span><b>{api.dinero(f.total)}</b></li>
          {fila(`Retención ITBIS ${f.ret_itbis_pct} %`, -f.itbis_retenido, 'text-muted-foreground')}{fila(`Retención ISR ${f.ret_isr_pct} %${f.isr_tipo ? ` · ${nombreDe(TIPOS_RET_ISR, f.isr_tipo)}` : ''}`, -f.isr_retenido, 'text-muted-foreground')}
          <li className="text-base font-extrabold text-primary dark:text-primary-claro"><span>A pagar al proveedor</span><b>{api.dinero(f.a_pagar)}</b></li>
          {f.pagado > 0 && <li><span>Pagado</span><b>{api.dinero(f.pagado)}</b></li>}
          {f.estado !== 'anulada' && <li className="border-t border-dashed border-border font-bold"><span>Saldo</span><b>{api.dinero(f.saldo)}</b></li>}
        </ul>
        {pg && <Tarjeta aria-label="Registrar pago" apilada>
          <h3 className={TITULO}><Icono n="banknote" /> Registrar pago</h3>
          <div className={REJILLA}>
            <Campo etiqueta="Monto" inputMode="decimal" claseEntrada="tabular-nums" value={pg.monto} onChange={(e) => setPg({ ...pg, monto: e.target.value.replace(/[^\d.,]/g, '') })} />
            <Fecha etiqueta="Fecha" min={f.fecha} max={hoy()} valor={pg.fecha} onCambiar={(v) => setPg({ ...pg, fecha: v })} />
            <Seleccion etiqueta="Sale de" className={ANCHO} valor={pg.origen} placeholder="Elige la caja o el banco…" onCambiar={(v) => setPg({ ...pg, origen: v })}
              opciones={(cat?.origenes ?? []).map((o) => ({ valor: o.valor, etiqueta: `${o.nombre} · ${api.dinero(o.saldo)}` }))} />
            <Seleccion etiqueta="Forma de pago (606)" className={ANCHO} valor={pg.forma} onCambiar={(v) => setPg({ ...pg, forma: v })}
              opciones={[{ valor: '', etiqueta: 'Según la caja o el banco' }, ...FORMAS_PAGO_606.filter(([k]) => !['04', '05', '06', '07'].includes(k)).map(([k, x]) => ({ valor: k, etiqueta: x }))]} />
            <Campo etiqueta="Referencia" className={ANCHO} maxLength={120} placeholder="Cheque, transferencia…" value={pg.referencia} onChange={(e) => setPg({ ...pg, referencia: e.target.value })} />
          </div>
          <div className={ACCIONES}><Boton variante="ghost" onClick={() => setPg(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={oc || !pg.origen} onClick={() => void pagar()}>Pagar</Boton></div>
        </Tarjeta>}
        <section aria-label="Pagos" className="grid gap-2"><h3 className={TITULO}><Icono n="history" /> Pagos</h3>
          {!d.pagos.length ? <p className={NOTA}>Todavía no tiene pagos.</p> : <ul className={RENGLONES}>{d.pagos.map((x) => <li key={x.id} className={cn(RENGLON, x.anulado && 'opacity-55 [&_b]:line-through')}>
            <span className="grid min-w-0"><b>{api.dinero(x.monto)} · {api.fd(x.fecha)}</b><small className={SUB}>{x.origen_nombre}{x.referencia ? ` · ${x.referencia}` : ''}{x.asiento ? ` · ${x.asiento}` : ''}{x.por ? ` · ${x.por}` : ''}{x.anulado ? ' · Anulado' : ''}</small></span>
            {editar && !x.anulado && <BotonIcono icono="undo-2" tono="danger" etiqueta="Anular este pago" onClick={() => void conMotivo('¿Anular este pago?', `${api.dinero(x.monto)} vuelve a «${x.origen_nombre}» y su asiento se revierte.`, 'Anular pago', (m) => api.anularPago(x.id, m))} />}</li>)}</ul>}
        </section>
        {f.notas && <p className={NOTA}><Icono n="sticky-note" /> {f.notas}</p>}
      </Apilado>}
    </Modal>
  );
}
