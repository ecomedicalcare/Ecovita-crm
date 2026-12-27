import { useCallback, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { PuntoVitalNota } from '@ecovita/shared';
import { CajaGrafica, sinMovimiento, chartTxt, usePaleta } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Lienzo } from '@/kit/graficas/Lienzo';

/** Tendencia de signos vitales del episodio: TA, FC, SpO₂, temperatura o peso; con 2 notas o más. */
const M: [string, string, (keyof PuntoVitalNota)[], string[]][] = [
  ['ta', 'TA', ['ta_s', 'ta_d'], ['Sistólica', 'Diastólica']], ['fc', 'FC', ['fc'], ['Frec. cardíaca']], ['spo2', 'SpO₂', ['spo2'], ['Saturación O₂']],
  ['temperatura', 'Temp.', ['temperatura'], ['Temperatura']], ['peso', 'Peso', ['peso'], ['Peso']],
];
export function TendenciaVitales({ puntos }: { puntos: PuntoVitalNota[] }) {
  const [m, setM] = useState('ta'), pal = usePaleta();
  // arq-1: el Lienzo del kit actualiza la misma gráfica al cambiar de signo (antes la destruía y la creaba)
  const cfg = useCallback((): ChartConfiguration => {
    const d = M.find((x) => x[0] === m)!, tc = chartTxt(), cols = [pal.acc, pal.series[3] ?? pal.acc];
    return { type: 'line', data: { labels: puntos.map((p) => p.fecha.slice(5).split('-').reverse().join('/')),
      datasets: d[2].map((k, i) => ({ label: d[3][i], data: puntos.map((p) => p[k] as number | null), borderColor: cols[i], backgroundColor: `${cols[i]}26`, fill: i === 0, tension: 0.3, spanGaps: true, pointRadius: 4 })) },
      options: { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 600 }, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { color: tc, boxWidth: 10 } }, tooltip: { callbacks: { title: (x) => `${x[0]?.label} · ${puntos[x[0]?.dataIndex ?? 0]?.codigo ?? ''}` } } },
        scales: { x: { grid: { display: false }, ticks: { color: tc } }, y: { ticks: { color: tc }, grid: { color: 'rgba(100,116,139,.12)' } } } } };
  }, [m, puntos, pal]);
  const sin = !puntos.some((p) => M.find((x) => x[0] === m)![2].some((k) => p[k] != null));
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label="Signo vital">
        {M.map(([v, t]) => <Chip key={v} seleccionado={m === v} className="pointer-coarse:h-12 pointer-coarse:min-w-12" onClick={() => setM(v)}>{t}</Chip>)}</div>
      <div className="flex h-64 min-w-0"><CajaGrafica vacia={sin} textoVacio="Ninguna nota lo registra"><Lienzo cfg={cfg} etiqueta={`Tendencia de ${M.find((x) => x[0] === m)![1]} en las notas`} /></CajaGrafica></div>
    </div>
  );
}
