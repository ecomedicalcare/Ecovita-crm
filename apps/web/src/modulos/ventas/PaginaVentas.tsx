import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ESTADO_VENTA, VISTAS_VENTAS, type VistaVentas } from '@ecovita/shared';
import { Icono, Paginacion, PestanasGoo } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import './ventas.css';

/**
 * Ventas y facturación (fin-4a, docs/plan-finanzas.md), hecho desde cero (Carlos, 24-nov-2026: la Facturación del CRM no
 * se migra). Pulso del mes (facturado, cobrado, por cobrar, vencido), buscador por cliente, número, NCF o RNC, vistas con su
 * número y la lista del kit; cada fila abre el documento. URL: ?vista ?q ?p.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

export default function PaginaVentas() {
  const { puede } = useAuth(), ir = useNavigate();
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_VENTAS.some(([k]) => k === sp.get('vista')) ? sp.get('vista') : 'facturas') as VistaVentas;
  const page = Number(sp.get('p')) || 1, [q, setQ] = useState(sp.get('q') ?? '');
  const k = api.claveLista(vista, sp.get('q') ?? '', page), { datos: d, error } = useConsulta(k, () => api.lista(k), { mantener: true, cadaMs: 60_000 });
  const urlSet = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v || (a === 'vista' && v === 'facturas')) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('q') ?? '')) urlSet({ q, p: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pu = d?.pulso;
  return (
    <div className="ck-page vt-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="receipt-text" /></span> Ventas y facturación</h1>
          <p className="ck-sub">Facturas con su comprobante fiscal, cotizaciones y cobros, en un solo lugar.</p></div>
        {puede('puede_crear_facturas') && <div className="ck-actions">
          <Link className="ck-btn ck-btn--ghost" to="/ventas/caja"><Icono n="banknote" /> Caja</Link>
          <Link className="ck-btn ck-btn--ghost" to="/ventas/nueva?tipo=cotizacion"><Icono n="file-pen-line" /> Cotización</Link>
          <Link className="ck-btn ck-btn--primary" to="/ventas/nueva"><Icono n="plus" /> Nueva factura</Link></div>}
      </header>
      <section className="ck-sec vt-pulso" aria-label="Este mes">
        {([['trending-up', 'Facturado este mes', pu?.facturadoMes, pu ? `${pu.facturasMes} factura${pu.facturasMes === 1 ? '' : 's'}` : ''], ['circle-check', 'Cobrado este mes', pu?.cobradoMes, 'recibos vigentes'],
          ['hourglass', 'Por cobrar', pu?.porCobrar, 'saldo de facturas emitidas'], ['triangle-alert', 'Vencido', pu?.vencido, 'pasó su fecha de pago']] as const).map(([ic, t, n, sub], i) => (
          <div key={t} className={`ck-card vt-kpi${i === 3 && n ? ' is-mal' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{n === undefined ? '—' : api.dinero(n)}</b><em>{sub}</em></div>))}
      </section>
      <section className="ck-sec"><div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por cliente, número, NCF o RNC" aria-label="Buscar documentos" onChange={(e) => setQ(e.target.value)} /></div></section>
      <PestanasGoo etiqueta="Vistas de ventas" activa={vista} onCambiar={(x) => urlSet({ vista: x, p: null })} pestanas={VISTAS_VENTAS.map(([v, t, ic]) => ({ valor: v, etiqueta: t, icono: ic, contador: d?.vistas[v] }))} />
      <section className="ck-card ck-lista" aria-busy={!d}>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="receipt-text" /></div><div className="ck-empty__t">{sp.get('q') ? 'Nada coincide con la búsqueda' : 'Todavía no hay documentos aquí'}</div>
              <div className="ck-empty__s">{vista === 'cotizaciones' ? 'Prepara una cotización y conviértela en factura cuando el cliente acepte.' : 'Crea la primera factura: elige el cliente, agrega los servicios y emítela con su NCF.'}</div></div>
              : <div className="ck-filas-cont"><div className="ck-filas is-sinchk vt-filas" role="table" aria-label="Documentos de venta">
                <div className="ck-fila is-cab" role="row"><span role="columnheader">Documento</span><span role="columnheader">Cliente</span><span role="columnheader">Fecha</span><span role="columnheader">Total</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
                {d.items.map((x, i) => {
                  const [et, tono] = ESTADO_VENTA[x.estado];
                  return (
                    <div key={x.id} role="row" className="ck-fila is-click" style={{ ['--i' as string]: Math.min(i, 12) }} onClick={() => ir(`/ventas/${x.id}`)}>
                      <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={x.tipo === 'cotizacion' ? 'file-pen-line' : 'receipt-text'} /></span>
                        <div className="ck-rec__t"><b className="ck-rec__name">{x.numero}</b><span className="ck-rec__sub">{x.ncf ? <span className="ck-code">{x.ncf}</span> : <small>{x.tipo === 'cotizacion' ? 'Cotización' : 'Sin NCF todavía'}</small>}<small>{x.items} línea{x.items === 1 ? '' : 's'}</small></span></div></div>
                      <div className="ck-fila__t"><span className="ck-fila__lbl">Cliente</span><b>{x.cliente_nombre}</b>{x.cliente_rnc && <small>{x.cliente_rnc}</small>}</div>
                      <div className="ck-fila__t"><span className="ck-fila__lbl">Fecha</span><b>{fd(x.fecha)}</b>{x.vence && x.tipo === 'factura' && <small className={x.estado === 'vencida' ? 'vt-mal' : ''}>Vence {fd(x.vence)}</small>}</div>
                      <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-monto">{api.dinero(x.total, x.moneda)}</b>{x.saldo > 0 && x.pagado > 0 && <small>Saldo {api.dinero(x.saldo, x.moneda)}</small>}</div>
                      <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag${tono ? ` ck-tag--${tono}` : ''}`}>{et}</span></div>
                      <div className="ck-fila__acts"><Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/ventas/${x.id}`} onClick={(e) => e.stopPropagation()}><Icono n="eye" /> Abrir</Link></div>
                    </div>);
                })}
              </div></div>}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => urlSet({ p })} />}
      </section>
    </div>
  );
}
