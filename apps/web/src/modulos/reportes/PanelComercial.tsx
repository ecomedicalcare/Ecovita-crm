import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { VISTAS_COM, type ComercialRep, type VistaCom } from '@ecovita/shared';
import { Boton, Icono, toast, usePaleta } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { guardar } from '../docmed/pdf/bytes';
import { Grafica } from './Grafica';
import { GraficaBarras } from '@/kit/graficas';
const rdLocal = (v: number) => `RD$ ${v.toLocaleString('es-DO', { maximumFractionDigits: 0 })}`;
import { Kpi, Leyenda, corto, etqFecha, rd } from './piezas';
import { TablaAntiguedad, TablaComercial, columnas } from './TablaComercial';
import type { FiltroRep } from './api';

/**
 * Pestaña Comerciales (rep-2, como Reportes comerciales de Kontab): Ventas, Compras, Por cliente, Por proveedor,
 * Productos y servicios y Antigüedad, elegidas con fichas (en la URL). Cada vista con sus KPI y su variación, la gráfica
 * del período, la tabla del kit y CSV (en la bitácora). Ventas pide «Ver facturas»; Compras, «Ver contabilidad».
 */
const KPIS: Record<string, [string, string, string][]> = {
  ventas: [['facturas', 'Facturas', 'receipt'], ['neto', 'Ingreso neto', 'banknote'], ['total', 'Total facturado', 'file-text'], ['saldo', 'Por cobrar (saldo)', 'hand-coins'],
    ['costo', 'Costo (productos)', 'package'], ['ganancia', 'Ganancia', 'piggy-bank'], ['margen', 'Margen', 'percent'], ['itbis', 'ITBIS', 'landmark']],
  compras: [['facturas', 'Facturas', 'receipt'], ['neto', 'Subtotal', 'shopping-cart'], ['itbis', 'ITBIS', 'landmark'], ['retenciones', 'Retenciones', 'scissors'],
    ['total', 'Total comprado', 'file-text'], ['saldo', 'Por pagar', 'hand-coins']],
};
const qs = (f: FiltroRep, v: VistaCom) => new URLSearchParams({ vista: v, rango: f.rango, ...(f.rango === 'custom' ? { desde: f.desde, hasta: f.hasta } : {}) }).toString();
const csvCelda = (x: unknown) => { const s = String(x ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function PanelComercial({ f }: { f: FiltroRep }) {
  const { puede } = useAuth(), [sp, setSp] = useSearchParams(), pal = usePaleta().series;
  const P = { ventas: puede('puede_ver_facturas'), compras: puede('puede_ver_contabilidad') };
  const vistas = VISTAS_COM.filter(([k]) => (['compras', 'proveedores'].includes(k) ? P.compras : k === 'antiguedad' ? P.ventas || P.compras : P.ventas));
  const v = (vistas.some(([k]) => k === sp.get('vista')) ? sp.get('vista') : vistas[0]?.[0] ?? 'ventas') as VistaCom;
  const clave = `/api/reportes/comercial?${qs(f, v)}`, { datos: d, error } = useConsulta(clave, () => api<ComercialRep>(clave, { cache: 'no-store' }), { mantener: true });
  const poner = (k: VistaCom) => { const n = new URLSearchParams(sp); n.set('vista', k); setSp(n, { replace: true }); };
  const graf = useCallback(() => ({ type: 'bar' as const, data: { labels: (d?.serie ?? []).map((s) => etqFecha(s.k, d!.rango.agrupar)), datasets: [
    { label: v === 'ventas' ? 'Facturado' : 'Comprado', data: (d?.serie ?? []).map((s) => s.a), backgroundColor: pal[0], borderRadius: 7, maxBarThickness: 26 },
    { label: v === 'ventas' ? 'Notas de crédito' : 'Pagado', data: (d?.serie ?? []).map((s) => s.b), backgroundColor: pal[3] ?? pal[1], borderRadius: 7, maxBarThickness: 26 }] },
  options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: (x: number) => corto(x) } } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps

  const csv = () => {
    if (!d) return;
    const filas: unknown[][] = [];
    if (d.antiguedad) for (const [t, x] of [['Por cobrar', d.antiguedad.cxc], ['Por pagar', d.antiguedad.cxp]] as const) {
      if (!x) continue;
      filas.push([t], ['Nombre', 'Facturas', 'Corriente', '1-30', '31-60', '61-90', '+90', 'Total'], ...x.filas.map((r) => [r.k, r.docs, r.corriente, r.d30, r.d60, r.d90, r.mas90, r.total]), []);
    } else { const cs = columnas(d); filas.push(cs.map(([t]) => t), ...d.filas.map((r) => [r.k, r.n, r.neto, r.itbis ?? '', r.total, r.otro ?? '', r.saldo ?? '', r.costo ?? '', r.ganancia ?? ''].slice(0, cs.length))); }
    const txt = '﻿' + [[`Reporte ${VISTAS_COM.find(([k]) => k === v)?.[1]} · ${d.rango.etiqueta}`], ...filas].map((r) => r.map(csvCelda).join(',')).join('\n');
    guardar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), `reporte_${v}_${d.rango.desde}_a_${d.rango.hasta}.csv`);
    void api('/api/reportes/csv', { method: 'POST', body: JSON.stringify({ vista: v, etiqueta: d.rango.etiqueta }) }).catch(() => undefined);
    toast('ok', 'CSV generado.');
  };

  if (!vistas.length) return <div className="ck-card rp-sinpermiso"><Icono n="lock" /><p>Los reportes comerciales piden «Ver facturas» o «Ver contabilidad».</p></div>;
  return <>
    <div className="rp-subbarra">
      <div className="ck-chips" role="group" aria-label="Reporte comercial">{vistas.map(([k, t, i]) => (
        <button key={k} type="button" className={`ck-chip${v === k ? ' is-active' : ''}`} aria-pressed={v === k} onClick={() => poner(k)}><Icono n={i} /> {t}</button>))}</div>
      <Boton variante="ghost" tamano="sm" icono="download" disabled={!d} onClick={csv}>CSV</Boton>
    </div>
    {error && <div className="ck-card rp-error" role="alert"><Icono n="triangle-alert" /><span>{error}</span></div>}
    {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
      {KPIS[v] && <div className="rp-kpis">{KPIS[v]!.map(([k, t, i]) => <Kpi key={k} etiqueta={t} icono={i} k={d.kpis[k]} />)}</div>}
      {d.serie && d.serie.length > 0 && <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="chart-column" /> {v === 'ventas' ? 'Facturado y notas de crédito' : 'Comprado y pagado'}</h2>
        <span className="rp-card__hint">{d.rango.etiqueta}</span></header>
        <GraficaBarras cfg={graf} clave="rep:comercial" etiqueta={v === 'ventas' ? 'Facturado y notas de crédito por fecha' : 'Comprado y pagado por fecha'} formato={rdLocal} />
        <Leyenda items={[[pal[0]!, v === 'ventas' ? 'Facturado' : 'Comprado'], [pal[3] ?? pal[1]!, v === 'ventas' ? 'Notas de crédito' : 'Pagado']]} /></article>}
      {d.antiguedad ? <>
        {d.antiguedad.cxc && <TablaAntiguedad titulo="Cuentas por cobrar" cuenta="Cliente" x={d.antiguedad.cxc} />}
        {d.antiguedad.cxp && <TablaAntiguedad titulo="Cuentas por pagar" cuenta="Proveedor" x={d.antiguedad.cxp} />}
      </> : <TablaComercial d={d} />}
      <p className="rp-nota"><Icono n="info" /> {d.nota}{v === 'ventas' && d.kpis.total ? ` Total del período: ${rd(d.kpis.total.v)}.` : ''}</p>
    </>}
  </>;
}
