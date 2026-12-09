import { memo, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration } from 'chart.js';
import type { StatsPacientes } from '@ecovita/shared';
import { Alternar, Icono, Vacio, aplicarTemaChart, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';

/**
 * Gráficas de pacientes en el panel «Resumen» (receta común, Carlos 9-dic-2026): altas por periodo con el total acumulado
 * (12 semanas, 6 o 12 meses; el periodo va en su cabecera) y la pirámide de edad y sexo, a lo ancho; y la cobertura de
 * seguro (top 5 + otros + sin seguro, con el % que tiene seguro en el centro), en media fila. Chart.js con el tema del kit.
 */
Chart.register(BarController, BarElement, LineController, LineElement, PointElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend);
aplicarTemaChart(Chart as never);
const C = { azul: '#3b82f6', rosa: '#ec4899', gris: '#94a3b8', ambar: '#d97706', morado: '#7c3aed', verde: '#059669' };
const suma = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; las demás siguen en Chart.js. */
function Grafica({ cfg, vacia, etiqueta }: { cfg: ChartConfiguration; vacia: boolean; etiqueta: string }) {
  const fija = useCallback(() => cfg, [cfg]);
  if (!vacia && cfg.type === 'bar') return <GraficaBarras cfg={fija} clave={`pa:${etiqueta}`} etiqueta={etiqueta} />;
  return <GraficaCanvas cfg={cfg} vacia={vacia} etiqueta={etiqueta} />;
}
function GraficaCanvas({ cfg, vacia, etiqueta }: { cfg: ChartConfiguration; vacia: boolean; etiqueta: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const g = useRef<Chart | null>(null);
  useEffect(() => {
    if (!ref.current || vacia) return;
    g.current?.destroy();
    g.current = new Chart(ref.current, cfg);
    return () => {
      g.current?.destroy();
      g.current = null;
    };
  }, [cfg, vacia]);
  return vacia ? <Vacio icono="chart-no-axes-combined" titulo="Aún no hay datos para mostrar" /> : <canvas ref={ref} aria-label={etiqueta} role="img" />;
}

interface Props {
  s: StatsPacientes | undefined;
  /** Selector de periodo de la gráfica de altas. */
  periodo?: ReactNode;
}
const PERIODOS: [string, string][] = [['12s', '12 semanas'], ['6m', '6 meses'], ['12m', '12 meses']];

/** Periodo de la gráfica de altas: va en la cabecera de esa misma gráfica. */
export function Periodo({ valor, poner }: { valor: string; poner: (p: string) => void }) {
  return <Alternar className="ck-sec__end" etiqueta="Periodo de la gráfica de altas" valor={valor} onCambiar={poner} opciones={PERIODOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />;
}

function Cabeza({ ico, t, hint, extra }: { ico: string; t: string; hint: string; extra?: ReactNode }) {
  return <header className="eco-pac-chart__head"><h3><span className="eco-pac-chart__ico"><Icono n={ico} /></span> {t}</h3><span>{hint}</span>{extra}</header>;
}

/** memo: las gráficas solo se rehacen cuando cambian los datos (no al escribir en el buscador). */
export const Analisis = memo(function Analisis({ s, periodo }: Props) {
  // El color principal sale de la paleta de «Personalizar» (y cambia con ella)
  const P = usePaleta();
  if (!s) return <div className="eco-pac-charts" aria-busy="true">{[0, 1, 2].map((i) => <article key={i} className="ck-card eco-pac-chart is-cargando" />)}</div>;
  const sr = s.serie;
  const es = s.edadSexo;
  const sg = s.seguros;
  const totS = suma(sg.map((x) => x.c));
  const conSeg = suma(sg.filter((x) => x.nombre !== 'Sin seguro registrado').map((x) => x.c));
  const pal = [P.acc, C.azul, C.morado, C.ambar, C.rosa, C.verde, C.gris];
  const altas: ChartConfiguration = {
    type: 'bar',
    data: { labels: sr.labels, datasets: [
      { type: 'bar', label: 'Nuevos pacientes', data: sr.altas, backgroundColor: P.acc, borderRadius: 8, maxBarThickness: 34, order: 2, crmGradient: true } as never,
      { type: 'line', label: 'Total acumulado', data: sr.acumulado, yAxisID: 'y1', borderColor: C.morado, backgroundColor: C.morado, borderWidth: 2.5, tension: 0.4, pointRadius: 0, pointHoverRadius: 5, order: 1 } as never,
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, y1: { position: 'right', grid: { display: false }, ticks: { precision: 0 } }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } },
  };
  const edad: ChartConfiguration = {
    type: 'bar',
    data: { labels: es.labels, datasets: [
      { label: 'Masculino', data: es.M.map((v) => -v), backgroundColor: C.azul, borderRadius: 6, maxBarThickness: 18 },
      { label: 'Femenino', data: es.F, backgroundColor: C.rosa, borderRadius: 6, maxBarThickness: 18 },
      { label: 'Otro', data: es.Otro, backgroundColor: C.gris, borderRadius: 6, maxBarThickness: 18 },
    ] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      scales: { x: { stacked: true, ticks: { callback: (v) => Math.abs(Number(v)) } }, y: { stacked: true, grid: { display: false } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${Math.abs(Number(c.parsed.x))}` } } } },
  };
  const seguro = {
    type: 'doughnut',
    data: { labels: sg.map((x) => x.nombre), datasets: [{ data: sg.map((x) => x.c), backgroundColor: sg.map((x, i) => (x.nombre === 'Sin seguro registrado' ? '#cbd5e1' : pal[i % pal.length]!)), borderWidth: 0, hoverOffset: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} (${totS ? Math.round((Number(c.parsed) / totS) * 100) : 0}%)` } } } },
 } as ChartConfiguration<'doughnut'>;
  return (
    <div className="eco-pac-charts">
      <article className="ck-card eco-pac-chart eco-pac-chart--ancha ck-resumen__ancha order-3">
        <Cabeza ico="chart-column" t="Altas de pacientes" hint="Nuevos por periodo y total acumulado" extra={periodo} />
        <div className="eco-pac-chart__box"><Grafica cfg={altas} vacia={suma(sr.altas) === 0 && s.activos === 0} etiqueta="Altas de pacientes por periodo" /></div>
      </article>
      <article className="ck-card eco-pac-chart ck-resumen__ancha order-6">
        <Cabeza ico="users-round" t="Edad y sexo" hint="Quiénes son nuestros pacientes" />
        <div className="eco-pac-chart__box"><Grafica cfg={edad} vacia={suma([...es.M, ...es.F, ...es.Otro]) === 0} etiqueta="Pirámide de edad y sexo" /></div>
      </article>
      <article className="ck-card eco-pac-chart eco-pac-chart--dona order-4">
        <Cabeza ico="shield-check" t="Cobertura de seguro" hint="Aseguradoras con más pacientes" />
        <div className="eco-pac-chart__box">
          <Grafica cfg={seguro as unknown as ChartConfiguration} vacia={totS === 0} etiqueta="Pacientes por seguro médico" />
          {totS > 0 && <div className="eco-pac-dona"><b>{Math.round((conSeg / totS) * 100)} %</b><span>con seguro</span></div>}
        </div>
      </article>
    </div>
  );
});
