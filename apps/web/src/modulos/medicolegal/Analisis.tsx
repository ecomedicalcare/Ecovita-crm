import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { StatsDl } from '@ecovita/shared';
import { Alternar, Cargando, Icono, sinMovimiento, chartTxt, FalloLinea, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Lienzo } from '@/kit/graficas/Lienzo';
import { useConsulta } from '@/lib/consulta';
import { claveStats, stats } from './api';


/** DocStats.graficas (documentos_legales.js): plegable; por período (barras apiladas por estado), por tipo, procedimientos y médicos. */
const FIG = 'm-0 min-w-0 rounded-lg border border-border bg-muted p-4', CAP = 'mb-2 text-sm font-bold text-muted-foreground';
const PAL = ['#6366f1', '#0d9488', '#f59e0b', '#ec4899', '#0ea5e9', '#84cc16', '#a855f7', '#f97316'];
/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; líneas y donas siguen en Chart.js. */
function Grafica({ cfg, etiqueta }: { cfg: () => ChartConfiguration; etiqueta: string }) {
  if (cfg().type === 'bar') return <GraficaBarras cfg={cfg} clave={`ml:${etiqueta}`} etiqueta={etiqueta} />;
  return <GraficaCanvas cfg={cfg} etiqueta={etiqueta} />;
}
function GraficaCanvas({ cfg, etiqueta }: { cfg: () => ChartConfiguration; etiqueta: string }) {
  return <Lienzo cfg={cfg} etiqueta={etiqueta} />;
}
function configs(s: StatsDl) {
  const txt = chartTxt(), grid = document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgba(148,163,184,.12)' : 'rgba(100,116,139,.12)';
  const base = { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false as const : { duration: 700, easing: 'easeOutQuart' as const }, plugins: { legend: { labels: { color: txt, boxWidth: 10, usePointStyle: true } } } };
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
  // arq-1: se arman solo si cambian los datos o el tema (antes, en cada render y con un key que rehacía todas las gráficas)
  const pal = usePaleta();
  const c = useMemo(() => (s ? configs(s) : null), [s, pal]);
  return (
    <details className="group ck-card" onToggle={(e) => setAbierto((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-4 font-bold [&::-webkit-details-marker]:hidden"><span className="ck-sec__ico"><Icono n="chart-column" /></span> Análisis <small className="text-sm font-medium text-muted-foreground max-sm:hidden">firmas por período, tipos, estudios y médicos</small><Icono n="chevron-down" className="ml-auto text-muted-foreground transition-transform group-open:rotate-180" /></summary>
      {abierto && <div className="flex flex-col gap-4 px-4 pb-4">
        <div><Alternar etiqueta="Período" valor={periodo} onCambiar={setPeriodo} opciones={[{ valor: '30d', etiqueta: '30 días' }, { valor: '6m', etiqueta: '6 meses' }, { valor: '12m', etiqueta: '12 meses' }]} /></div>
        {!c && error ? <FalloLinea mensaje="No se pudo cargar el análisis" onReintentar={recargar} /> : !c ? <Cargando n={3} /> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <figure className={`${FIG} md:col-span-2 xl:col-span-3`}><figcaption className={CAP}>Documentos por período</figcaption><div className="relative h-56"><Grafica cfg={c.serie} etiqueta="Documentos por período" /></div></figure>
          <figure className={FIG}><figcaption className={CAP}>Por tipo de documento</figcaption><div className="relative h-56"><Grafica cfg={c.tipo} etiqueta="Por tipo" /></div></figure>
          <figure className={FIG}><figcaption className={CAP}>Procedimientos más frecuentes</figcaption><div className="relative h-56"><Grafica cfg={c.proc} etiqueta="Procedimientos" /></div></figure>
          <figure className={FIG}><figcaption className={CAP}>Por médico que realiza</figcaption><div className="relative h-56"><Grafica cfg={c.medico} etiqueta="Por médico" /></div></figure>
        </div>}
      </div>}
    </details>
  );
}
