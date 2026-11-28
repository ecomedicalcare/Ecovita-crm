import { useEffect, useRef, useState } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, Tooltip, type ChartConfiguration } from 'chart.js';
import type { StatsDl } from '@ecovita/shared';
import { Alternar, Icono, REDUCIDO, aplicarTemaChart, chartTxt, FalloLinea } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { useConsulta } from '@/lib/consulta';
import { claveStats, stats } from './api';

Chart.register(BarController, BarElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend);
aplicarTemaChart(Chart as never);

/** DocStats.graficas (documentos_legales.js): plegable; por período (barras apiladas por estado), por tipo, procedimientos y médicos. */
const PAL = ['#6366f1', '#0d9488', '#f59e0b', '#ec4899', '#0ea5e9', '#84cc16', '#a855f7', '#f97316'];
/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; líneas y donas siguen en Chart.js. */
function Grafica({ cfg, etiqueta }: { cfg: () => ChartConfiguration; etiqueta: string }) {
  if (cfg().type === 'bar') return <GraficaBarras cfg={cfg} clave={`ml:${etiqueta}`} etiqueta={etiqueta} />;
  return <GraficaCanvas cfg={cfg} etiqueta={etiqueta} />;
}
function GraficaCanvas({ cfg, etiqueta }: { cfg: () => ChartConfiguration; etiqueta: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tema, setTema] = useState(document.documentElement.getAttribute('data-theme'));
  useEffect(() => { const o = new MutationObserver(() => setTema(document.documentElement.getAttribute('data-theme'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  useEffect(() => { if (!ref.current) return; const g = new Chart(ref.current, cfg()); return () => g.destroy(); }, [cfg, tema]);
  return <canvas ref={ref} aria-label={etiqueta} />;
}
function configs(s: StatsDl) {
  const txt = chartTxt(), grid = document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgba(148,163,184,.12)' : 'rgba(100,116,139,.12)';
  const base = { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false as const : { duration: 700, easing: 'easeOutQuart' as const }, plugins: { legend: { labels: { color: txt, boxWidth: 10, usePointStyle: true } } } };
  const ejeX = { ticks: { color: txt }, grid: { display: false } }, ejeY = { beginAtZero: true, ticks: { color: txt, precision: 0 }, grid: { color: grid } };
  const ser = s.serie;
  const barH = (d: { nombre: string; c: number }[], col: string): ChartConfiguration => ({ type: 'bar', data: { labels: d.map((r) => r.nombre), datasets: [{ data: d.map((r) => r.c), backgroundColor: col, borderRadius: 6 }] },
    options: { ...base, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: ejeY, y: ejeX } } });
  return {
    serie: (): ChartConfiguration => ({ type: 'bar', data: { labels: ser.labels, datasets: [
      { label: 'Firmados', data: ser.firmado, backgroundColor: '#6366f1', borderRadius: 6, stack: 'a' }, { label: 'Por firmar', data: ser.pendiente, backgroundColor: '#f59e0b', borderRadius: 6, stack: 'a' },
      { label: 'Revocados', data: ser.revocado, backgroundColor: '#a78bfa', borderRadius: 6, stack: 'a' }, { label: 'Anulados', data: ser.anulado, backgroundColor: '#f87171', borderRadius: 6, stack: 'a' }] },
      options: { ...base, scales: { x: { stacked: true, ...ejeX }, y: { stacked: true, ...ejeY } } } }),
    tipo: (): ChartConfiguration => ({ type: 'doughnut', data: { labels: s.por_tipo.map((r) => r.nombre), datasets: [{ data: s.por_tipo.map((r) => r.c), backgroundColor: PAL, borderWidth: 0 }] },
      options: { ...base, cutout: '64%', plugins: { legend: { position: 'bottom', labels: { color: txt, boxWidth: 10, usePointStyle: true } } } } as ChartConfiguration['options'] }),
    proc: () => barH(s.por_proc, '#0d9488'), medico: () => barH(s.por_medico, '#818cf8'),
  };
}

export function Analisis() {
  const [abierto, setAbierto] = useState(false), [periodo, setPeriodo] = useState('6m');
  const { datos: s, error, recargar } = useConsulta(claveStats(periodo), () => stats(claveStats(periodo)), { activa: abierto, mantener: true });
  const c = s ? configs(s) : null;
  return (
    <details className="ck-card dlg-analisis" onToggle={(e) => setAbierto((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span className="ck-sec__ico"><Icono n="chart-column" /></span> Análisis <small>firmas por período, tipos, estudios y médicos</small><Icono n="chevron-down" className="dlg-analisis__flecha" /></summary>
      {abierto && <div className="dlg-analisis__body">
        <div className="dlg-periodo"><Alternar etiqueta="Período" valor={periodo} onCambiar={setPeriodo} opciones={[{ valor: '30d', etiqueta: '30 días' }, { valor: '6m', etiqueta: '6 meses' }, { valor: '12m', etiqueta: '12 meses' }]} /></div>
        {!c && error ? <FalloLinea mensaje="No se pudo cargar el análisis" onReintentar={recargar} /> : !c ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <div className="dlg-charts" key={periodo + (s?.total ?? 0)}>
          <figure className="dlg-chart dlg-chart--wide"><figcaption>Documentos por período</figcaption><div className="dlg-chart__box"><Grafica cfg={c.serie} etiqueta="Documentos por período" /></div></figure>
          <figure className="dlg-chart"><figcaption>Por tipo de documento</figcaption><div className="dlg-chart__box"><Grafica cfg={c.tipo} etiqueta="Por tipo" /></div></figure>
          <figure className="dlg-chart"><figcaption>Procedimientos más frecuentes</figcaption><div className="dlg-chart__box"><Grafica cfg={c.proc} etiqueta="Procedimientos" /></div></figure>
          <figure className="dlg-chart"><figcaption>Por médico que realiza</figcaption><div className="dlg-chart__box"><Grafica cfg={c.medico} etiqueta="Por médico" /></div></figure>
        </div>}
      </div>}
    </details>
  );
}
