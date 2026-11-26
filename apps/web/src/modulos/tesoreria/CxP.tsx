import { useNavigate } from 'react-router-dom';
import type { CxP } from '@ecovita/shared';
import { Icono, EstadoCarga } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Tesorería › Por pagar (reporte_cxp del CRM: gastos pendientes y saldos de facturas de compra) y › Por cobrar (fin-7c2:
 * saldos de facturas de venta), por antigüedad y por contacto; cada fila abre su estado de cuenta.
 */
const TRAMOS = [['por_vencer', 'Por vencer'], ['d0_30', '0–30 días'], ['d31_60', '31–60'], ['d61_90', '61–90'], ['d90', 'Más de 90']] as const;

function Antiguedad({ clave, pedir, cobrar }: { clave: string; pedir: () => Promise<CxP>; cobrar: boolean }) {
  const { datos: d, error, recargar } = useConsulta(clave, pedir, { mantener: true }), ir = useNavigate();
  if (!d && error) return <EstadoCarga q={{ cargando: false, error, recargar }} titulo="No se pudo cargar" />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const quien = cobrar ? 'Cliente' : 'Proveedor';
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-tramos" aria-label="Por antigüedad">
        <div className="ck-card ts-kpi ts-kpi--total"><span><Icono n={cobrar ? 'hand-coins' : 'hourglass'} /></span><small>Total por {cobrar ? 'cobrar' : 'pagar'}</small><b>{api.dinero(d.total)}</b></div>
        {TRAMOS.map(([k, l]) => <div key={k} className={`ck-card ts-tramo${k === 'd61_90' || k === 'd90' ? ' ts-tramo--mal' : ''}`}><small>{l}</small><b>{api.dinero(d.tramos[k])}</b>
          <span className="ts-barra" aria-hidden="true"><i style={{ width: `${d.total ? Math.round((d.tramos[k] / d.total) * 100) : 0}%` }} /></span></div>)}
      </section>
      <section className="ck-card ck-lista" aria-label={`Por ${quien.toLowerCase()}`}>
        {!d.proveedores.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="circle-check" /></div><div className="ck-empty__t">No hay nada por {cobrar ? 'cobrar' : 'pagar'}</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ts-cxp" role="table" aria-label={`Por ${quien.toLowerCase()}`}>
            <div className="ck-fila is-cab" role="row"><span>{quien}</span><span>Total</span>{TRAMOS.map(([k, l]) => <span key={k}>{l}</span>)}</div>
            {d.proveedores.map((x) => <div key={`${x.contacto_id ?? ''}${x.proveedor}`} className={`ck-fila${x.contacto_id ? ' is-click' : ''}`} role="row"
              title={x.contacto_id ? 'Ver su estado de cuenta' : 'No está en Contactos: sin estado de cuenta'} onClick={() => x.contacto_id && ir(`/contactos/${x.contacto_id}/estado`)}>
              <div className="ck-fila__t"><b>{x.proveedor}</b><small>{x.n} documento{x.n === 1 ? '' : 's'}{x.contacto_id ? ' · estado de cuenta' : ''}</small></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{api.dinero(x.total)}</b></div>
              {TRAMOS.map(([k, l]) => <div key={k} className="ck-fila__t"><span className="ck-fila__lbl">{l}</span><span className={`vt-num${x[k] && (k === 'd61_90' || k === 'd90') ? ' ts-sale' : ''}`}>{x[k] ? api.dinero(x[k]) : '—'}</span></div>)}
            </div>)}
          </div></div>}
      </section>
      <p className="ck-hint">Corte: {d.corte}. Se cuenta desde el vencimiento (o la fecha si no tiene). {cobrar ? 'Los cobros se registran en la factura (Ventas) o en la Caja.'
        : 'Los gastos se pagan editándolos y marcándolos «Pagado»; las facturas de proveedor, en Compras › Registrar pago.'}</p>
    </div>
  );
}

export const CuentasPorPagar = () => <Antiguedad clave="/api/tesoreria/cxp" pedir={api.cxp} cobrar={false} />;
export const CuentasPorCobrar = () => <Antiguedad clave="/api/tesoreria/cxc" pedir={api.cxc} cobrar />;
