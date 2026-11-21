import { useEffect, useRef, useState } from 'react';
import { CategoryScale, Chart, Filler, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import type { PuntoVitalNota } from '@ecovita/shared';
import { Alternar, REDUCIDO, aplicarTemaChart, chartTxt, usePaleta } from '@/kit';

Chart.register(LineController, LineElement, PointElement, Filler, CategoryScale, LinearScale, Tooltip, Legend);
aplicarTemaChart(Chart as never);

/** Tendencia de signos vitales del episodio (initTendencia del CRM): TA, FC, SpO₂, temperatura o peso; con 2 notas o más. */
const M: [string, string, (keyof PuntoVitalNota)[], string[]][] = [
  ['ta', 'TA', ['ta_s', 'ta_d'], ['Sistólica', 'Diastólica']], ['fc', 'FC', ['fc'], ['Frec. cardíaca']], ['spo2', 'SpO₂', ['spo2'], ['Saturación O₂']],
  ['temperatura', 'Temp.', ['temperatura'], ['Temperatura']], ['peso', 'Peso', ['peso'], ['Peso']],
];
export function TendenciaVitales({ puntos }: { puntos: PuntoVitalNota[] }) {
  const [m, setM] = useState('ta'), ref = useRef<HTMLCanvasElement>(null), pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const d = M.find((x) => x[0] === m)!, tc = chartTxt(), cols = [pal.acc, '#ef4444'];
    const g = new Chart(ref.current, { type: 'line', data: { labels: puntos.map((p) => p.fecha.slice(5).split('-').reverse().join('/')),
      datasets: d[2].map((k, i) => ({ label: d[3][i], data: puntos.map((p) => p[k] as number | null), borderColor: cols[i], backgroundColor: `${cols[i]}26`, fill: i === 0, tension: 0.3, spanGaps: true, pointRadius: 4 })) },
      options: { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 600 }, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { color: tc, boxWidth: 10 } }, tooltip: { callbacks: { title: (x) => `${x[0]?.label} · ${puntos[x[0]?.dataIndex ?? 0]?.codigo ?? ''}` } } },
        scales: { x: { grid: { display: false }, ticks: { color: tc } }, y: { ticks: { color: tc }, grid: { color: 'rgba(100,116,139,.12)' } } } } });
    return () => g.destroy();
  }, [m, puntos, pal]);
  return (
    <div className="ck-card nt-tend">
      <Alternar etiqueta="Signo vital" valor={m} onCambiar={setM} opciones={M.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
      <div className="nt-chart__box"><canvas ref={ref} role="img" aria-label={`Tendencia de ${M.find((x) => x[0] === m)![1]} en las notas del episodio`} /></div>
    </div>
  );
}
