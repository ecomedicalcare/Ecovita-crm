import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { REPORTES_CTB, type ContablesRep, type KpiRep } from '@ecovita/shared';
import { Icono, usePaleta, Cargando } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import type { FiltroRep } from './api';
import { Grafica } from './Grafica';
import { GraficaBarras } from '@/kit/graficas';
const rdLocal = (v: number) => `RD$ ${v.toLocaleString('es-DO', { maximumFractionDigits: 0 })}`;
import { Kpi, Leyenda, corto, rd, Tarjeta, Vacio, ErrorRep, Enlace, ENLACES } from './piezas';
import { CIFRAS, DOS, NOTA, RENGLONES, RENGLON } from './clases';
import { cn } from '@/lib/utils';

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
  if (!puede('puede_ver_contabilidad')) return <Vacio txt="Los reportes contables piden «Ver contabilidad»." />;
  const per = d ? `desde=${d.desde}&hasta=${d.hasta_calc}` : '';
  const enlace = (r: string) => (r === 'balance' && d ? `/contabilidad?tab=reportes&r=balance&hasta=${d.hasta_calc}&comparar=${d.prev_hasta}` : `/contabilidad?tab=reportes&r=${r}&${per}`);
  return <>
    {error && <ErrorRep txt={error} />}
    {!d ? <Cargando n={2} /> : <>
      <div className={CIFRAS}>{d.kpis.map((x) => <Kpi key={x.k} etiqueta={x.t} icono={x.icono} k={aKpi(x)} />)}</div>
      <div className={DOS}>
        {d.serie.length > 0 && <Tarjeta icono="chart-column" titulo="Ingresos y egresos por mes" hint={<>{d.etiqueta}</>}>
          <GraficaBarras cfg={graf} clave="rep:contables" etiqueta="Ingresos y egresos por mes" formato={rdLocal} />
          <Leyenda items={[[pal[0]!, 'Ingresos'], [pal[3] ?? pal[1]!, 'Costos y gastos']]} /></Tarjeta>}
        <Tarjeta icono="scale" titulo="Balance y efectivo" hint={<>Al {d.hasta_calc.split('-').reverse().join('/')}</>}>
          <ul className={RENGLONES}>
            <li className={RENGLON}><span>Activo<small>{d.balance.antes ? `Antes: ${rd(d.balance.antes.activo)}` : ''}</small></span><b>{rd(d.balance.activo)}</b></li>
            <li className={RENGLON}><span>Pasivo + patrimonio<small>Incluye el resultado del período</small></span><b>{rd(d.balance.pasivo + d.balance.patrimonio + d.balance.resultado)}</b></li>
            <li className={cn(RENGLON, Math.abs(d.balance.diferencia) < 0.01 ? 'text-ok-texto' : 'text-destructive-texto')}><span>{Math.abs(d.balance.diferencia) < 0.01 ? 'El balance cuadra' : 'El balance no cuadra'}<small>Diferencia</small></span><b>{rd(d.balance.diferencia)}</b></li>
            <li className={RENGLON}><span>Efectivo al final<small>Entró {rd(d.flujo.entradas)} · salió {rd(d.flujo.salidas)}</small></span><b>{rd(d.flujo.saldo_final)}</b></li>
            <li className={RENGLON}><span>ITBIS a pagar<small>Facturado {rd(d.itbis.facturado)} · adelantado {rd(d.itbis.adelantado)} · retenido {rd(d.itbis.retenido)}</small></span><b>{rd(d.itbis.a_pagar)}</b></li>
          </ul></Tarjeta>
      </div>
      <Tarjeta icono="calculator" titulo="Reportes contables" hint={<>Se abren en Contabilidad con este mismo período</>}>
        <div className={ENLACES}>
          {REPORTES_CTB.map(([k, t, i, s]) => <Enlace key={k} to={enlace(k)} icono={i} titulo={t} sub={s} />)}
          <Enlace to="/contabilidad?tab=mayor" icono="library" titulo="Mayor" sub="Movimientos y saldo de una cuenta" />
          <Enlace to="/contabilidad?tab=asientos" icono="book-open" titulo="Libro diario" sub="Todos los asientos" />
        </div></Tarjeta>
      <Tarjeta icono="landmark" titulo="Reportes fiscales (DGII)" hint={<>Los marcados «fin-10» llegan con el calendario fiscal</>}>
        <div className={ENLACES}>{FISCALES.map(([t, s, i, u]) => {
          const to = u === 'itbis' ? enlace('itbis') : u;
          return <Enlace key={t} to={to} icono={i} titulo={t} sub={s} pronto="fin-10" />;
        })}</div></Tarjeta>
      <p className={NOTA}><Icono n="info" /> Las cifras salen de los asientos confirmados (los mismos reportes de Contabilidad). Se comparan con {d.prev_desde.split('-').reverse().join('/')} – {d.prev_hasta.split('-').reverse().join('/')}.</p>
    </>}
  </>;
}
