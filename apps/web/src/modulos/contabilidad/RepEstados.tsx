import { Link } from 'react-router-dom';
import type { Balance, CuentaMonto, Resultados } from '@ecovita/shared';
import { Icono } from '@/kit';
import { dinero } from './api';
import { mesTxt, pct } from './apiReportes';

/**
 * Estados financieros (fin-8b2): Estado de resultados (cuenta por cuenta contra el período anterior, márgenes y mes a mes)
 * y Balance general (activo = pasivo + patrimonio + resultado, comparable con otra fecha). Cada cuenta abre su mayor.
 */
export const Kpis = ({ l }: { l: [string, string, number, string?][] }) => (
  <section className="ck-sec ts-pulso ctb-rep-kpis">{l.map(([ic, t, v, sub]) => (
    <div key={t} className="ck-card ts-kpi"><span><Icono n={ic} /></span><small>{t}</small><b className={v < 0 ? 'ts-sale' : ''}>{dinero(v)}</b>{sub && <em>{sub}</em>}</div>))}</section>
);
const Var = ({ a, b, malo }: { a: number; b: number; malo?: boolean }) => { const p = pct(a, b);
  return p === null ? <span className="ctb-var0">—</span> : <span className={`ctb-var ${p === 0 ? '' : (p > 0) !== !!malo ? 'is-bien' : 'is-mal'}`}>{p > 0 ? '+' : ''}{p}%</span>; };

function Seccion({ titulo, l, total, comp, malo }: { titulo: string; l: CuentaMonto[]; total: number; comp?: number; malo?: boolean }) {
  return (<>
    <div className="ctb-est__sec" role="row"><b>{titulo}</b></div>
    {!l.length && <div className="ctb-est__fila is-vacia" role="row"><span>Sin movimientos</span></div>}
    {l.map((c) => <div key={c.id} className="ctb-est__fila" role="row"><Link to={`/contabilidad?tab=mayor&cuenta=${c.id}`}><small>{c.codigo}</small> {c.nombre}</Link>
      <b className="vt-num">{dinero(c.monto)}</b>{comp !== undefined && <><span className="vt-num">{dinero(c.anterior)}</span><Var a={c.monto} b={c.anterior} malo={malo} /></>}</div>)}
    <div className="ctb-est__tot" role="row"><span>Total {titulo.toLowerCase()}</span><b className="vt-num">{dinero(total)}</b>{comp !== undefined && <><span className="vt-num">{dinero(comp)}</span><Var a={total} b={comp} malo={malo} /></>}</div>
  </>);
}

export function VistaResultados({ x }: { x: Resultados }) {
  const a = x.anterior, max = Math.max(1, ...x.serie.map((s) => Math.max(s.ingresos, s.egresos)));
  const crit = a.criterio === 'mes_anterior' ? 'el mes anterior' : 'las mismas fechas del año pasado';
  return (
    <div className="ck-apilado">
      <Kpis l={[['trending-up', 'Ingresos', x.ingresos], ['trending-down', 'Costos y gastos', x.costos + x.gastos], ['sigma', x.utilidad_neta >= 0 ? 'Utilidad neta' : 'Pérdida neta', x.utilidad_neta, x.margen !== null ? `Margen ${x.margen}%` : undefined],
        ['history', 'Utilidad del período anterior', a.utilidad_neta, crit]]} />
      <div className="ctb-est ctb-est--comp" role="table" aria-label="Estado de resultados">
        <div className="ctb-est__cab" role="row"><span>Cuenta</span><span>Este período</span><span>Anterior</span><span>Cambio</span></div>
        <Seccion titulo="Ingresos" l={x.detalle.ingreso} total={x.ingresos} comp={a.ingresos} />
        <Seccion titulo="Costos" l={x.detalle.costo} total={x.costos} comp={a.costos} malo />
        <div className="ctb-est__res" role="row"><span>Utilidad bruta</span><b className="vt-num">{dinero(x.utilidad_bruta)}</b><span className="vt-num">{dinero(a.ingresos - a.costos)}</span><span /></div>
        <Seccion titulo="Gastos" l={x.detalle.gasto} total={x.gastos} comp={a.gastos} malo />
        <div className="ctb-est__res is-final" role="row"><span>{x.utilidad_neta >= 0 ? 'Utilidad neta' : 'Pérdida neta'}</span><b className="vt-num">{dinero(x.utilidad_neta)}</b>
          <span className="vt-num">{dinero(a.utilidad_neta)}</span><Var a={x.utilidad_neta} b={a.utilidad_neta} /></div>
      </div>
      {x.serie.length > 1 && <section className="ctb-serie" aria-label="Mes a mes"><h3>Mes a mes</h3>
        {x.serie.map((s) => <div key={s.mes} className="ctb-serie__m"><span>{mesTxt(s.mes)}</span>
          <span className="ctb-serie__b"><i className="is-in" style={{ width: `${(s.ingresos / max) * 100}%` }} /><i className="is-out" style={{ width: `${(s.egresos / max) * 100}%` }} /></span>
          <b className={`vt-num${s.utilidad < 0 ? ' ts-sale' : ''}`}>{dinero(s.utilidad)}</b></div>)}
        <p className="ck-hint"><i className="ctb-leg is-in" /> Ingresos <i className="ctb-leg is-out" /> Costos y gastos · a la derecha, la utilidad del mes.</p></section>}
      <p className="ck-hint ctb-noprint"><Icono n="info" /> Sin el asiento de cierre anual (si no, el año saldría en cero). Comparado con {crit}.</p>
    </div>
  );
}

export function VistaBalance({ x }: { x: Balance }) {
  const comp = !!x.comparar, a = x.antes, cuadra = Math.abs(x.diferencia) < 0.01;
  return (
    <div className="ck-apilado">
      <Kpis l={[['wallet', 'Activo', x.activo], ['hourglass', 'Pasivo', x.pasivo], ['landmark', 'Patrimonio + resultado', x.patrimonio + x.resultado]]} />
      <p className={`ctb-cuadre ${cuadra ? 'is-ok' : 'is-mal'}`}><Icono n={cuadra ? 'scale' : 'circle-alert'} /> {cuadra ? 'Cuadra: Activo = Pasivo + Patrimonio + Resultado' : `No cuadra por ${dinero(x.diferencia)}: revisa los saldos de apertura de las cuentas`}</p>
      <div className={`ctb-est${comp ? ' ctb-est--comp' : ''}`} role="table" aria-label="Balance general">
        <div className="ctb-est__cab" role="row"><span>Cuenta</span><span>Saldo</span>{comp && <><span>Al comparar</span><span>Cambio</span></>}</div>
        <Seccion titulo="Activo" l={x.grupos.activo} total={x.activo} comp={comp ? a?.activo : undefined} />
        <Seccion titulo="Pasivo" l={x.grupos.pasivo} total={x.pasivo} comp={comp ? a?.pasivo : undefined} malo />
        <Seccion titulo="Patrimonio" l={x.grupos.patrimonio} total={x.patrimonio} comp={comp ? a?.patrimonio : undefined} />
        <div className="ctb-est__fila" role="row"><span>Resultado acumulado (aún sin cerrar)</span><b className="vt-num">{dinero(x.resultado)}</b>{comp && <><span className="vt-num">{dinero(a?.resultado ?? 0)}</span><span /></>}</div>
        <div className="ctb-est__res is-final" role="row"><span>Pasivo + patrimonio + resultado</span><b className="vt-num">{dinero(x.pasivo_patrimonio)}</b>{comp && <><span /><span /></>}</div>
      </div>
    </div>
  );
}
