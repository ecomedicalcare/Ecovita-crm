import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { REPORTES_CTB, type ContablesRep, type KpiRep } from '@ecovita/shared';
import { Icono, usePaleta } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import type { FiltroRep } from './api';
import { Grafica } from './Grafica';
import { GraficaBarras } from '@/kit/graficas';
const rdLocal = (v: number) => `RD$ ${v.toLocaleString('es-DO', { maximumFractionDigits: 0 })}`;
import { Kpi, Leyenda, corto, rd } from './piezas';

/**
 * Pestaña Contables y fiscales (rep-5): resumen comparado con el período anterior hecho con los MISMOS reportes de
 * Contabilidad (resultados, ITBIS, flujo, balance) y, debajo, cada reporte contable y fiscal abierto en su módulo con el
 * mismo período (no se copian). Lo fiscal que todavía no existe (607, IT-1…) dice que llega con fin-10; el IR-17 y el IR-3 abren Nómina › Declaraciones.
 */
const qs = (f: FiltroRep) => new URLSearchParams({ rango: f.rango, ...(f.rango === 'custom' ? { desde: f.desde, hasta: f.hasta } : {}) }).toString();
const aKpi = (x: ContablesRep['kpis'][number]): KpiRep => ({ v: x.v, prev: x.prev, delta: x.delta, serie: null, fmt: x.fmt, inv: x.inv });
const FISCALES: [string, string, string, string | null][] = [
  ['606', 'Compras y gastos con NCF (TXT de la DGII)', 'file-spreadsheet', '/compras?tab=606'],
  ['ITBIS', 'Facturado, adelantado y a pagar', 'percent', 'itbis'],
  ['608', 'Comprobantes anulados', 'ban', '/configuracion/finanzas?s=comprobantes'],
  ['607', 'Ventas con NCF', 'file-text', null], ['609', 'Pagos al exterior', 'globe', null], ['IT-1', 'Declaración de ITBIS', 'landmark', null],
  ['IR-17', 'Retenciones de ISR (con Nómina)', 'scissors', '/nomina?pestana=declaraciones'], ['IR-3', 'Retenciones de asalariados (con Nómina)', 'users', '/nomina?pestana=declaraciones'], ['Calendario fiscal', 'Fechas y alertas de cada obligación', 'calendar-clock', null],
];

export function PanelContables({ f }: { f: FiltroRep }) {
  const { puede } = useAuth(), pal = usePaleta().series;
  const clave = `/api/reportes/contables?${qs(f)}`, { datos: d, error } = useConsulta(clave, () => api<ContablesRep>(clave, { cache: 'no-store' }), { mantener: true, activa: puede('puede_ver_contabilidad') });
  const graf = useCallback(() => ({ type: 'bar' as const, data: { labels: (d?.serie ?? []).map((s) => s.mes), datasets: [
    { label: 'Ingresos', data: (d?.serie ?? []).map((s) => s.ingresos), backgroundColor: pal[0], borderRadius: 7, maxBarThickness: 26 },
    { label: 'Costos y gastos', data: (d?.serie ?? []).map((s) => s.egresos), backgroundColor: pal[3] ?? pal[1], borderRadius: 7, maxBarThickness: 26 }] },
  options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: (x: number) => corto(x) } } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!puede('puede_ver_contabilidad')) return <div className="ck-card rp-sinpermiso"><Icono n="lock" /><p>Los reportes contables piden «Ver contabilidad».</p></div>;
  const per = d ? `desde=${d.desde}&hasta=${d.hasta_calc}` : '';
  const enlace = (r: string) => (r === 'balance' && d ? `/contabilidad?tab=reportes&r=balance&hasta=${d.hasta_calc}&comparar=${d.prev_hasta}` : `/contabilidad?tab=reportes&r=${r}&${per}`);
  return <>
    {error && <div className="ck-card rp-error" role="alert"><Icono n="triangle-alert" /><span>{error}</span></div>}
    {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
      <div className="rp-kpis rp-kpis--conc">{d.kpis.map((x) => <Kpi key={x.k} etiqueta={x.t} icono={x.icono} k={aKpi(x)} />)}</div>
      <div className="rp-dos">
        {d.serie.length > 0 && <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="chart-column" /> Ingresos y egresos por mes</h2><span className="rp-card__hint">{d.etiqueta}</span></header>
          <GraficaBarras cfg={graf} clave="rep:contables" etiqueta="Ingresos y egresos por mes" formato={rdLocal} />
          <Leyenda items={[[pal[0]!, 'Ingresos'], [pal[3] ?? pal[1]!, 'Costos y gastos']]} /></article>}
        <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="scale" /> Balance y efectivo</h2><span className="rp-card__hint">Al {d.hasta_calc.split('-').reverse().join('/')}</span></header>
          <ul className="rp-alms">
            <li><span>Activo<small>{d.balance.antes ? `Antes: ${rd(d.balance.antes.activo)}` : ''}</small></span><b>{rd(d.balance.activo)}</b></li>
            <li><span>Pasivo + patrimonio<small>Incluye el resultado del período</small></span><b>{rd(d.balance.pasivo + d.balance.patrimonio + d.balance.resultado)}</b></li>
            <li className={Math.abs(d.balance.diferencia) < 0.01 ? 'is-ok' : 'is-mal'}><span>{Math.abs(d.balance.diferencia) < 0.01 ? 'El balance cuadra' : 'El balance no cuadra'}<small>Diferencia</small></span><b>{rd(d.balance.diferencia)}</b></li>
            <li><span>Efectivo al final<small>Entró {rd(d.flujo.entradas)} · salió {rd(d.flujo.salidas)}</small></span><b>{rd(d.flujo.saldo_final)}</b></li>
            <li><span>ITBIS a pagar<small>Facturado {rd(d.itbis.facturado)} · adelantado {rd(d.itbis.adelantado)} · retenido {rd(d.itbis.retenido)}</small></span><b>{rd(d.itbis.a_pagar)}</b></li>
          </ul></article>
      </div>
      <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="calculator" /> Reportes contables</h2><span className="rp-card__hint">Se abren en Contabilidad con este mismo período</span></header>
        <div className="rp-otros">
          {REPORTES_CTB.map(([k, t, i, s]) => <Link key={k} className="rp-otro" to={enlace(k)}><span className="rp-otro__ico"><Icono n={i} /></span><span><b>{t}</b><small>{s}</small></span><Icono n="chevron-right" /></Link>)}
          <Link className="rp-otro" to="/contabilidad?tab=mayor"><span className="rp-otro__ico"><Icono n="library" /></span><span><b>Mayor</b><small>Movimientos y saldo de una cuenta</small></span><Icono n="chevron-right" /></Link>
          <Link className="rp-otro" to="/contabilidad?tab=asientos"><span className="rp-otro__ico"><Icono n="book-open" /></span><span><b>Libro diario</b><small>Todos los asientos</small></span><Icono n="chevron-right" /></Link>
        </div></article>
      <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="landmark" /> Reportes fiscales (DGII)</h2><span className="rp-card__hint">Los marcados «fin-10» llegan con el calendario fiscal</span></header>
        <div className="rp-otros">{FISCALES.map(([t, s, i, u]) => {
          const to = u === 'itbis' ? enlace('itbis') : u;
          return to ? <Link key={t} className="rp-otro" to={to}><span className="rp-otro__ico"><Icono n={i} /></span><span><b>{t}</b><small>{s}</small></span><Icono n="chevron-right" /></Link>
            : <div key={t} className="rp-otro is-off" aria-disabled="true"><span className="rp-otro__ico"><Icono n={i} /></span><span><b>{t}</b><small>{s}</small></span><span className="ck-tag">fin-10</span></div>;
        })}</div></article>
      <p className="rp-nota"><Icono n="info" /> Las cifras salen de los asientos confirmados (los mismos reportes de Contabilidad). Se comparan con {d.prev_desde.split('-').reverse().join('/')} – {d.prev_hasta.split('-').reverse().join('/')}.</p>
    </>}
  </>;
}
