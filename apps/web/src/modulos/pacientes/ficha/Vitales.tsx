import { memo, useCallback } from 'react';
import type { Chart, ChartConfiguration } from 'chart.js';
import type { DatosFicha } from '@ecovita/shared';
import { usePaleta } from '@/kit';
import { Lienzo } from '@/kit/graficas/Lienzo';

/** Relleno de la sistólica: rojo suave que se desvanece hacia abajo (el crmGradient del CRM). */
const degradado = (c: { chart: Chart }) => {
  const a = c.chart.chartArea;
  if (!a) return 'rgba(220,38,38,.12)';
  const g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
  g.addColorStop(0, 'rgba(220,38,38,.28)');
  g.addColorStop(1, 'rgba(220,38,38,0)');
  return g;
};

export const Vitales = memo(function Vitales({ v }: { v: DatosFicha['vitales'] }) {
  const P = usePaleta();
  // arq-1: el Lienzo del kit la crea una vez y la actualiza en su lugar
  const cfg = useCallback((): ChartConfiguration => ({
      type: 'line',
      data: { labels: v.map((x) => x.f), datasets: [
        { label: 'Sistólica (mmHg)', data: v.map((x) => x.sis), borderColor: '#dc2626', backgroundColor: degradado, pointBackgroundColor: '#dc2626', fill: 'start', tension: 0.4, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2.5 } as never,
        { label: 'Diastólica (mmHg)', data: v.map((x) => x.dia), borderColor: '#2563eb', backgroundColor: '#2563eb', tension: 0.4, pointRadius: 3, pointHoverRadius: 5, borderWidth: 2.5, fill: false },
        { label: 'Peso (kg)', data: v.map((x) => x.peso), yAxisID: 'y1', borderColor: P.acc, backgroundColor: P.acc, borderDash: [6, 4], tension: 0.4, pointRadius: 3, borderWidth: 2, fill: false, spanGaps: true },
        { label: 'FC (lpm)', data: v.map((x) => x.fc), borderColor: '#d97706', backgroundColor: '#d97706', tension: 0.4, pointRadius: 3, borderWidth: 2, fill: false, hidden: true, spanGaps: true },
      ] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { y: { grid: { drawOnChartArea: true } }, y1: { position: 'right', grid: { display: false } }, x: { grid: { display: false } } },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } },
    }), [v, P]);
  return <div className="relative h-70"><Lienzo cfg={cfg} etiqueta="Presión arterial y peso por evaluación" /></div>;
});
