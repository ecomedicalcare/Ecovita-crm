import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ESTADO_COMPRA, VISTAS_COMPRAS, type FacturaCompra, type VistaCompras } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Paginacion } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { DetalleCompra } from './DetalleCompra';
import { ModalCompra } from './ModalCompra';

/**
 * Compras › Facturas de proveedor: pulso (por pagar, vencido, comprado y retenido del mes), buscador, vistas y la lista
 * del kit; cada fila abre su detalle (pagos, pagar, anular). URL: ?vc ?qc ?pc ?ver.
 */
export function Facturas() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad');
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_COMPRAS.some(([k]) => k === sp.get('vc')) ? sp.get('vc') : 'por_pagar') as VistaCompras, page = Number(sp.get('pc')) || 1;
  const [q, setQ] = useState(sp.get('qc') ?? ''), [form, setForm] = useState<Partial<FacturaCompra> | null>(null);
  const k = api.claveLista(vista, sp.get('qc') ?? '', page), { datos: d, error, recargar } = useConsulta(k, () => api.lista(k), { mantener: true });
  const url = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('qc') ?? '')) url({ qc: q, pc: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // ?nuevo=1 (hoja «Crear», app-3): abre «Registrar factura» y se quita de la URL
  useEffect(() => { if (!sp.get('nuevo')) return; if (crear) setForm({}); url({ nuevo: null }); }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const verId = sp.get('ver') ?? '', // fin-14c: id público (UUID)
    pu = d?.pulso;
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-pulso" aria-label="Compras de un vistazo">
        {([['hourglass', 'Por pagar', pu?.porPagar], ['triangle-alert', 'Vencido', pu?.vencido], ['shopping-cart', 'Comprado este mes', pu?.compradoMes], ['landmark', 'Retenido este mes', pu?.retenidoMes]] as const).map(([ic, t, n], i) => (
          <div key={t} className={`ck-card ts-kpi${i === 1 && n ? ' is-neg' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{n === undefined ? '—' : api.dinero(n)}</b></div>))}
      </section>
      <section className="ck-sec ts-gbarra">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por proveedor, NCF, RNC o número" aria-label="Buscar compras" onChange={(e) => setQ(e.target.value)} /></div>
        {crear && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Registrar factura</Boton>}
      </section>
      <Alternar etiqueta="Vistas de compras" valor={vista} onCambiar={(v) => url({ vc: v === 'por_pagar' ? null : v, pc: null })} className="ts-vistas"
        opciones={VISTAS_COMPRAS.map(([v, e, i]) => ({ valor: v, etiqueta: `${e}${d ? ` · ${d.vistas[v] ?? 0}` : ''}`, icono: i }))} />
      <section className="ck-card ck-lista" aria-busy={!d}>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !d ? <div className="eco-esqueleto"><i /><i /></div>
            : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="file-text" /></div><div className="ck-empty__t">{sp.get('qc') ? 'Nada coincide con la búsqueda' : 'Nada en esta vista'}</div>
              <div className="ck-empty__s">Registra la factura del proveedor con su NCF: queda por pagar y entra sola en el 606.</div></div>
              : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cp-filas" role="table" aria-label="Facturas de proveedor">
                <div className="ck-fila is-cab" role="row"><span role="columnheader">Compra</span><span role="columnheader">Proveedor</span><span role="columnheader">Fecha</span><span role="columnheader">Total</span><span role="columnheader">Saldo</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
                {d.items.map((f, i) => { const [et, tono] = ESTADO_COMPRA[f.estado]; return (
                  <div key={f.id} role="row" className="ck-fila is-click" style={{ ['--i' as string]: Math.min(i, 12) }} onClick={() => url({ ver: f.publicId ?? f.id })}>
                    <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n="file-text" /></span><div className="ck-rec__t"><b className="ck-rec__name">{f.numero}</b><span className="ck-rec__sub">{f.ncf ? <span className="ck-code">{f.ncf}</span> : <small>Sin NCF</small>}</span></div></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Proveedor</span><b>{f.proveedor}</b>{f.rnc && <small>{f.rnc}</small>}</div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Fecha</span><b>{api.fd(f.fecha)}</b>{f.vence && f.saldo > 0 && <small className={f.vencida ? 'vt-mal' : ''}>Vence {api.fd(f.vence)}</small>}</div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{api.dinero(f.total)}</b>{f.itbis_retenido + f.isr_retenido > 0 && <small>Retenido {api.dinero(f.itbis_retenido + f.isr_retenido)}</small>}</div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className="vt-num">{f.estado === 'anulada' ? '—' : api.dinero(f.saldo)}</b></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ck-tag--${tono}`}>{et}</span>{f.asiento && <small>{f.asiento}</small>}</div>
                    <div className="ck-fila__acts"><BotonIcono icono="eye" etiqueta={`Abrir ${f.numero}`} onClick={(e) => { e.stopPropagation(); url({ ver: f.publicId ?? f.id }); }} /></div>
                  </div>); })}
              </div></div>}
        {d && d.total > 25 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => url({ pc: p > 1 ? p : null })} />}
      </section>
      {form && <ModalCompra inicial={form} onCerrar={(id) => { setForm(null); if (id) { void recargar(); url({ ver: id }); } }} />}
      {verId && !form && <DetalleCompra id={verId} onEditar={(f) => setForm(f)} onCerrar={() => { url({ ver: null }); void recargar(); }} />}
    </div>
  );
}
