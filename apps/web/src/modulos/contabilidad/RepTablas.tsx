import { Link } from 'react-router-dom';
import type { Balanza, Centros, Flujo, Itbis } from '@ecovita/shared';
import { Icono } from '@/kit';
import { dinero } from './api';
import { mesTxt } from './apiReportes';
import { Kpis } from './RepEstados';

/**
 * Reportes en lista (fin-8b2): Balanza de comprobación, Flujo de efectivo, ITBIS y Centros de costo, con la lista del kit
 * (`.ck-lista` + `.ck-filas`) y su fila de totales.
 */
type Col = [string, string?];
const Lista = ({ cls, cols, filas, tot, vacio }: { cls: string; cols: Col[]; filas: React.ReactNode[][]; tot?: React.ReactNode[]; vacio: string }) => (
  <div className="ck-lista ctb-rep-lista">{!filas.length ? <div className="ck-empty"><div className="ck-empty__t">{vacio}</div></div>
    : <div className="ck-filas-cont"><div className={`ck-filas is-sinchk ${cls}`} role="table">
      <div className="ck-fila is-cab" role="row">{cols.map(([t]) => <span key={t}>{t}</span>)}</div>
      {filas.map((f, i) => <div key={i} role="row" className="ck-fila">{f.map((v, j) => <div key={j} className={j ? 'ck-fila__t' : 'ck-fila__main ck-fila__t'}>
        {j > 0 && <span className="ck-fila__lbl">{cols[j]![0]}</span>}{typeof v === 'number' ? <span className="vt-num">{dinero(v)}</span> : v}</div>)}</div>)}
      {tot && <div role="row" className="ck-fila ctb-rep-tot">{tot.map((v, j) => <div key={j} className="ck-fila__t">{j > 0 && <span className="ck-fila__lbl">{cols[j]![0]}</span>}
        {typeof v === 'number' ? <b className="vt-num">{dinero(v)}</b> : <b>{v}</b>}</div>)}</div>}
    </div></div>}</div>
);

export function VistaBalanza({ x }: { x: Balanza }) {
  return (<div className="ck-apilado">
    <p className={`ctb-cuadre ${x.cuadra ? 'is-ok' : 'is-mal'}`}><Icono n={x.cuadra ? 'scale' : 'circle-alert'} /> {x.cuadra ? `Cuadra: Debe ${dinero(x.total_debe)} = Haber ${dinero(x.total_haber)}` : `No cuadra: diferencia de ${dinero(x.total_debe - x.total_haber)}`}</p>
    <Lista cls="ctb-rep-bz" vacio="Sin movimientos confirmados en estas fechas" cols={[['Cuenta'], ['Tipo'], ['Debe'], ['Haber'], ['Saldo']]}
      filas={x.cuentas.map((c) => [<Link key="c" to={`/contabilidad?tab=mayor&cuenta=${c.id}`}><small className="ck-code">{c.codigo}</small> {c.nombre}</Link>, <small key="t">{c.tipo}</small>, c.debe, c.haber, c.saldo])}
      tot={['Totales', '', x.total_debe, x.total_haber, '']} />
  </div>);
}

export function VistaFlujo({ x }: { x: Flujo }) {
  return (<div className="ck-apilado">
    <Kpis l={[['flag', 'Saldo al empezar', x.saldo_inicial], ['arrow-down-left', 'Entró', x.entradas], ['arrow-up-right', 'Salió', x.salidas], ['sigma', 'Saldo al terminar', x.saldo_final, `Hoy: ${dinero(x.saldo_hoy)}`]]} />
    <Lista cls="ctb-rep-fl" vacio="Sin movimientos de caja o banco en estas fechas" cols={[['Mes'], ['Entró'], ['Salió'], ['Neto'], ['Saldo']]}
      filas={x.meses.map((m) => [<b key="m">{mesTxt(m.mes)}</b>, m.entradas, m.salidas, <b key="n" className={`vt-num${m.neto < 0 ? ' ts-sale' : ''}`}>{dinero(m.neto)}</b>, m.saldo])} />
    <Lista cls="ctb-rep-fl" vacio="" cols={[['De dónde'], ['Entró'], ['Salió'], ['Neto']]}
      filas={x.categorias.filter((c) => c.entradas || c.salidas).map((c) => [<b key="c">{c.nombre}</b>, c.entradas, c.salidas, <b key="n" className={`vt-num${c.neto < 0 ? ' ts-sale' : ''}`}>{dinero(c.neto)}</b>])}
      tot={['Total', x.entradas, x.salidas, x.entradas - x.salidas]} />
  </div>);
}

export function VistaItbis({ x }: { x: Itbis }) {
  const t = x.total;
  return (<div className="ck-apilado">
    <Kpis l={[['receipt-text', 'ITBIS facturado (ventas)', t.facturado], ['shopping-cart', 'ITBIS adelantado (compras)', t.adelantado], ['hand-coins', 'ITBIS retenido a proveedores', t.retenido],
      ['landmark', 'Estimado a pagar (IT-1)', t.a_pagar]]} />
    <Lista cls="ctb-rep-it" vacio="Sin ventas, compras ni gastos con ITBIS en estas fechas" cols={[['Mes'], ['Ventas gravadas'], ['ITBIS facturado'], ['Compras con NCF'], ['ITBIS adelantado'], ['Retenido'], ['A pagar']]}
      filas={x.meses.map((m) => [<b key="m">{mesTxt(m.mes)}</b>, m.ventas, m.facturado, m.compras, m.adelantado, m.retenido, <b key="p" className="vt-num">{dinero(m.a_pagar)}</b>])}
      tot={['Total', t.ventas, t.facturado, t.compras, t.adelantado, t.retenido, t.a_pagar]} />
    {t.sin_ncf > 0 && <p className="ctb-cuadre is-mal"><Icono n="triangle-alert" /> {dinero(t.sin_ncf)} de ITBIS en gastos sin NCF válido: no se puede adelantar. Corrige el NCF en Gastos si lo tienes.</p>}
    {x.en_cuenta !== null && <p className="ck-hint"><Icono n="info" /> En la cuenta {x.cuenta} hay {dinero(x.en_cuenta)} del período (lo contabilizado).</p>}
    <p className="ck-hint ctb-noprint"><Icono n="info" /> Estimado orientativo: facturado − adelantado + retenido. Lo confirma el contador al llenar el IT-1 de la DGII.</p>
  </div>);
}

export function VistaCentros({ x }: { x: Centros }) {
  const max = Math.max(1, ...x.centros.map((c) => Math.abs(c.resultado)));
  return (<Lista cls="ctb-rep-cc" vacio="Sin movimientos de ingresos o gastos en estas fechas" cols={[['Centro'], ['Ingresos'], ['Costos'], ['Gastos'], ['Resultado'], ['Margen']]}
    filas={x.centros.map((c) => [<b key="n">{c.nombre}</b>, c.ingresos, c.costos, c.gastos, <b key="r" className={`vt-num${c.resultado < 0 ? ' ts-sale' : ''}`}>{dinero(c.resultado)}</b>,
      <span key="m" className="ctb-margen"><i className={c.resultado < 0 ? 'is-mal' : ''} style={{ width: `${(Math.abs(c.resultado) / max) * 100}%` }} /><small>{c.margen === null ? '—' : `${c.margen}%`}</small></span>])}
    tot={['Total', x.centros.reduce((s, c) => s + c.ingresos, 0), x.centros.reduce((s, c) => s + c.costos, 0), x.centros.reduce((s, c) => s + c.gastos, 0), x.centros.reduce((s, c) => s + c.resultado, 0), '']} />);
}
