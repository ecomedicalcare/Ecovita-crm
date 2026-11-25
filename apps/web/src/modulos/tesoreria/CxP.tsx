import { Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/** Tesorería › Por pagar (reporte_cxp del CRM): gastos pendientes y saldos de facturas de compra, por antigüedad y por proveedor. */
const TRAMOS = [['por_vencer', 'Por vencer'], ['d0_30', '0–30 días'], ['d31_60', '31–60'], ['d61_90', '61–90'], ['d90', 'Más de 90']] as const;

export function CuentasPorPagar() {
  const { datos: d } = useConsulta('/api/tesoreria/cxp', api.cxp, { mantener: true });
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-tramos" aria-label="Por antigüedad">
        <div className="ck-card ts-kpi ts-kpi--total"><span><Icono n="hourglass" /></span><small>Total por pagar</small><b>{api.dinero(d.total)}</b></div>
        {TRAMOS.map(([k, l]) => <div key={k} className={`ck-card ts-tramo${k === 'd61_90' || k === 'd90' ? ' ts-tramo--mal' : ''}`}><small>{l}</small><b>{api.dinero(d.tramos[k])}</b>
          <span className="ts-barra" aria-hidden="true"><i style={{ width: `${d.total ? Math.round((d.tramos[k] / d.total) * 100) : 0}%` }} /></span></div>)}
      </section>
      <section className="ck-card ck-lista" aria-label="Por proveedor">
        {!d.proveedores.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="circle-check" /></div><div className="ck-empty__t">No hay nada por pagar</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ts-cxp" role="table" aria-label="Por proveedor">
            <div className="ck-fila is-cab" role="row"><span>Proveedor</span><span>Total</span>{TRAMOS.map(([k, l]) => <span key={k}>{l}</span>)}</div>
            {d.proveedores.map((x) => <div key={x.proveedor} className="ck-fila" role="row">
              <div className="ck-fila__t"><b>{x.proveedor}</b><small>{x.n} documento{x.n === 1 ? '' : 's'}</small></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{api.dinero(x.total)}</b></div>
              {TRAMOS.map(([k, l]) => <div key={k} className="ck-fila__t"><span className="ck-fila__lbl">{l}</span><span className={`vt-num${x[k] && (k === 'd61_90' || k === 'd90') ? ' ts-sale' : ''}`}>{x[k] ? api.dinero(x[k]) : '—'}</span></div>)}
            </div>)}
          </div></div>}
      </section>
      <p className="ck-hint">Corte: {d.corte}. Se cuenta desde el vencimiento (o la fecha si no tiene). Los gastos se pagan editándolos y marcándolos «Pagado»; las facturas de proveedor, en Compras › Registrar pago.</p>
    </div>
  );
}
