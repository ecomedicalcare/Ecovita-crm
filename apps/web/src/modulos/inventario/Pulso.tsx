import { memo, useEffect, useRef } from 'react';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import type { ResumenInv, VistaInv } from '@ecovita/shared';
import { Contador, Icono, REDUCIDO, aplicarTemaChart, chartTxt, corta, nf, usePaleta } from '@/kit';
import { rd, rdCorto } from './util';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
aplicarTemaChart(Chart as never);

/**
 * Pulso del inventario (inventario.php · ivSecPulso): valor de lo que hay, entradas contra salidas en valor (30 días),
 * salud del stock por estado y consumo por área. Cada cifra lleva a su vista.
 */
const Grafica = memo(function Grafica({ serie }: { serie: ResumenInv['serie'] }) {
  const ref = useRef<HTMLCanvasElement>(null), g = useRef<Chart | null>(null), pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const tc = chartTxt();
    g.current?.destroy();
    g.current = new Chart(ref.current, {
      type: 'bar',
      data: { labels: serie.map((x) => corta(x.d)), datasets: [
        { label: 'Entradas', data: serie.map((x) => x.e), backgroundColor: '#059669', borderRadius: 4, maxBarThickness: 12 },
        { label: 'Salidas', data: serie.map((x) => x.s), backgroundColor: '#ea580c', borderRadius: 4, maxBarThickness: 12 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 700 },
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false, callbacks: { label: (it) => `${it.dataset.label}: ${rd(Number(it.raw))}` } } },
        scales: { x: { grid: { display: false }, ticks: { color: tc, maxTicksLimit: 8, font: { size: 10 } } },
          y: { beginAtZero: true, ticks: { color: tc, font: { size: 10 }, callback: (v) => rdCorto(Number(v)).replace('RD$ ', '') }, grid: { color: 'rgba(100,116,139,.12)' } } } },
    });
    return () => { g.current?.destroy(); g.current = null; };
  }, [serie, pal]);
  return <canvas ref={ref} aria-label="Valor de entradas y salidas por día, últimos 30 días" />;
});

const SALUD = [['agotados', 'Agotados', '#dc2626', 'agotados'], ['criticos', 'Bajo mínimo', '#ea580c', 'reponer'], ['bajos', 'Por reponer', '#d97706', 'reponer'],
  ['en_orden', 'En orden', '#059669', 'todos'], ['sin_registro', 'Sin registrar', '#94a3b8', 'sin_registro']] as const;

export function PulsoInv({ r, vista }: { r: ResumenInv | undefined; vista: (v: VistaInv) => void }) {
  if (!r) return <div className="ck-card ck-pulse iv-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = r.kpi, tot = Math.max(1, SALUD.reduce((a, [c]) => a + k[c], 0)), hay = r.serie.some((x) => x.e || x.s);
  const e30 = r.serie.reduce((a, x) => a + x.e, 0), s30 = r.serie.reduce((a, x) => a + x.s, 0), maxA = Math.max(1, ...r.areas.map((a) => a.v));
  return (
    <div className="ck-card ck-pulse iv-pulse"><span className="ck-pulse__shape" aria-hidden="true" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Valor del inventario</span>
        <span className="ck-big iv-valor"><small className="iv-rd">RD$</small><Contador valor={Math.round(k.valor)} /></span>
        <div className="ck-facts">
          <span className="ck-fact"><Icono n="boxes" /> <b>{nf(k.activos)}</b> artículo(s) activos</span>
          {k.agotados > 0 && <button type="button" className="ck-fact ck-fact--danger iv-fact" onClick={() => vista('agotados')}><Icono n="package-x" /> <b>{nf(k.agotados)}</b> agotado(s)</button>}
          {k.reponer > 0 && <button type="button" className="ck-fact ck-fact--warn iv-fact" onClick={() => vista('reponer')}><Icono n="shopping-cart" /> <b>{nf(k.reponer)}</b> por reponer</button>}
          {k.vencidos + k.por_vencer > 0 && <button type="button" className="ck-fact ck-fact--warn iv-fact" onClick={() => vista('vencer')}><Icono n="calendar-clock" /> <b>{nf(k.vencidos + k.por_vencer)}</b> por vencer</button>}
          {!k.agotados && !k.reponer && k.activos - k.sin_registro > 0 && <span className="ck-fact ck-fact--ok"><Icono n="circle-check" /> Todo en orden</span>}
        </div>
        <div className="ck-note"><Icono n="calendar-check" /> Hoy: <b>{nf(r.hoy.e)}</b> entrada(s) · <b>{nf(r.hoy.s)}</b> salida(s)</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Entradas y salidas · 30 días</span>
        <div className={`ck-chartbox iv-chartbox${hay ? '' : ' is-empty'}`}><Grafica serie={r.serie} /><div className="ck-chartbox__empty">Sin movimientos en estos días</div></div>
        <div className="ck-legend"><span style={{ ['--k' as string]: '#059669' }}>Entradas <b>{rdCorto(e30)}</b></span><span style={{ ['--k' as string]: '#ea580c' }}>Salidas <b>{rdCorto(s30)}</b></span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Salud del stock</span>
        <div className="ck-meter" role="img" aria-label="Artículos por estado de existencia">{SALUD.map(([c, l, col]) => <i key={c} style={{ background: col, width: `${(k[c] / tot) * 100}%` }} title={`${l}: ${k[c]}`} />)}</div>
        <div className="ck-legend iv-saludleg">{SALUD.map(([c, l, col, v]) => k[c] && c !== 'en_orden'
          ? <button type="button" key={c} className="iv-legbtn" style={{ ['--k' as string]: col }} onClick={() => vista(v)}>{l} <b>{nf(k[c])}</b></button>
          : <span key={c} style={{ ['--k' as string]: col }}>{l} <b>{nf(k[c])}</b></span>)}</div>
        <span className="ck-lbl iv-lbl2">Consumo por área · 30 días</span>
        <ol className="iv-areas">{r.areas.length ? r.areas.map((a, i) => <li key={a.area} style={{ ['--i' as string]: i }}><span className="iv-areas__n">{a.area}</span>
          <span className="ck-bar"><i style={{ width: `${Math.round((a.v / maxA) * 100)}%` }} /></span><b>{rdCorto(a.v)}</b></li>)
          : <li className="ck-muted iv-areas__vacio">Sin salidas de consumo en 30 días.</li>}</ol>
      </div>
    </div>
  );
}
