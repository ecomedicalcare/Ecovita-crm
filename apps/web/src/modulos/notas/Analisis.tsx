import { memo, useEffect, useRef, useState, useCallback } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip, type ChartConfiguration } from 'chart.js';
import { EVOLUCIONES, type PeriodoNotas, type StatsNotas } from '@ecovita/shared';
import { Alternar, Icono, REDUCIDO, aplicarTemaChart, chartTxt, nf, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';

Chart.register(LineController, LineElement, PointElement, Filler, BarController, BarElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend);
aplicarTemaChart(Chart as never);

/**
 * Análisis (4 gráficas del CRM con período 30 días / 6 meses / 12 meses): actividad (firmadas, borradores, anuladas),
 * evolución clínica (dona, sin anuladas), evolución en el tiempo (apilada) y médicos que firman (top 7). Cada una con
 * «Ver datos» (tabla accesible) y se redibuja con el tema y la paleta de Personalizar.
 */
const VERDE = EVOLUCIONES.mejora.color, AMBAR = EVOLUCIONES.estable.color, ROJO = EVOLUCIONES.empeora.color;
type Cfg = (tc: string, acc: string) => ChartConfiguration;

/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; líneas y donas siguen en Chart.js. */
const Lienzo = memo(function Lienzo({ cfg, etiqueta }: { cfg: Cfg; etiqueta: string }) {
  const pal = usePaleta(), fija = useCallback(() => cfg(chartTxt(), pal.acc), [cfg, pal]);
  if (fija().type === 'bar') return <GraficaBarras cfg={fija} clave={`ne:${etiqueta}`} etiqueta={etiqueta} />;
  return <LienzoCanvas cfg={cfg} etiqueta={etiqueta} />;
});
const LienzoCanvas = memo(function LienzoCanvas({ cfg, etiqueta }: { cfg: Cfg; etiqueta: string }) {
  const ref = useRef<HTMLCanvasElement>(null), pal = usePaleta();
  const [tema, setTema] = useState(document.documentElement.getAttribute('data-theme'));
  useEffect(() => { const o = new MutationObserver(() => setTema(document.documentElement.getAttribute('data-theme'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!ref.current) return;
    const c = cfg(chartTxt(), pal.acc);
    c.options = { ...c.options, animation: REDUCIDO ? false : { duration: 650 } };
    const g = new Chart(ref.current, c);
    return () => g.destroy();
  }, [cfg, pal, tema]);
  return <canvas ref={ref} role="img" aria-label={etiqueta} />;
});

function Tarjeta({ titulo, hint, vacio, filas, ancha, children }: { titulo: string; hint: string; vacio: boolean; filas: [string, ...(number | string)[]][]; ancha?: boolean; children: React.ReactNode }) {
  const [tabla, setTabla] = useState(false);
  return (
    <figure className={`ck-card nt-chart${ancha ? ' nt-chart--ancha' : ''}`}>
      <figcaption className="nt-chart__head"><span><b>{titulo}</b><small>{hint}</small></span>
        {!vacio && <button type="button" className="nt-chart__ver" aria-pressed={tabla} onClick={() => setTabla(!tabla)}><Icono n={tabla ? 'chart-column' : 'table'} /> {tabla ? 'Ver gráfica' : 'Ver datos'}</button>}</figcaption>
      {vacio ? <div className="nt-chart__vacio"><Icono n="chart-no-axes-column" /> Sin notas en este período</div>
        : tabla ? <div className="nt-chart__tabla"><table><tbody>{filas.map(([k, ...v]) => <tr key={k}><th scope="row">{k}</th>{v.map((x, i) => <td key={i}>{typeof x === 'number' ? nf(x) : x}</td>)}</tr>)}</tbody></table></div>
        : <div className="nt-chart__box">{children}</div>}
    </figure>
  );
}

const ejes = (tc: string, apilado = false) => ({
  x: { stacked: apilado, grid: { display: false }, ticks: { color: tc, maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { size: 10 } } },
  y: { stacked: apilado, beginAtZero: true, ticks: { color: tc, precision: 0, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } },
});

export const Analisis = memo(function Analisis({ s, periodo, setPeriodo }: { s: StatsNotas | undefined; periodo: PeriodoNotas; setPeriodo: (p: PeriodoNotas) => void }) {
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return (
    <section className="ck-sec">
      <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="chart-column" /></span><h2>Análisis</h2>
        <Alternar etiqueta="Período de las gráficas" className="nt-periodo" valor={periodo} onCambiar={(v) => setPeriodo(v as PeriodoNotas)}
          opciones={[{ valor: '30d', etiqueta: '30 días' }, { valor: '6m', etiqueta: '6 meses' }, { valor: '12m', etiqueta: '12 meses' }]} /></div>
      {!s ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : (() => {
        const se = s.serie, ev = s.por_evol, es = s.evol_serie, totEv = ev.mejora + ev.estable + ev.empeora;
        const act: Cfg = (tc, acc) => ({ type: 'line', data: { labels: se.labels, datasets: [
          { label: 'Firmadas', data: se.finalizado, borderColor: acc, backgroundColor: `${acc}33`, fill: true, tension: 0.3, cubicInterpolationMode: 'monotone', pointRadius: 2 },
          { label: 'Borradores', data: se.borrador, borderColor: AMBAR, backgroundColor: AMBAR, borderWidth: 2, pointRadius: 0, tension: 0.3, cubicInterpolationMode: 'monotone' },
          { label: 'Anuladas', data: se.anulado, borderColor: '#94a3b8', borderDash: [5, 4], borderWidth: 2, pointRadius: 0 } ] },
          options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: ejes(tc), plugins: { legend: { position: 'bottom', labels: { color: tc, boxWidth: 10 } } } } });
        const dona: Cfg = (tc) => ({ type: 'doughnut', data: { labels: ['Mejora', 'Estable', 'Empeora'], datasets: [{ data: [ev.mejora, ev.estable, ev.empeora], backgroundColor: [VERDE, AMBAR, ROJO], borderWidth: 0, hoverOffset: 8 }] },
          options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom', labels: { color: tc, boxWidth: 10 } },
            tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} (${totEv ? Math.round((Number(c.parsed) * 100) / totEv) : 0}%)` } } } } });
        const apil: Cfg = (tc) => ({ type: 'bar', data: { labels: es.labels, datasets: [
          { label: 'Mejora', data: es.mejora, backgroundColor: VERDE, borderRadius: 4, maxBarThickness: 24 }, { label: 'Estable', data: es.estable, backgroundColor: AMBAR, borderRadius: 4, maxBarThickness: 24 },
          { label: 'Empeora', data: es.empeora, backgroundColor: ROJO, borderRadius: 4, maxBarThickness: 24 } ] },
          options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: ejes(tc, true), plugins: { legend: { position: 'bottom', labels: { color: tc, boxWidth: 10 } } } } });
        const med: Cfg = (tc, acc) => ({ type: 'bar', data: { labels: s.por_medico.map((m) => (m.nombre.length > 28 ? `${m.nombre.slice(0, 27)}…` : m.nombre)), datasets: [{ label: 'Notas', data: s.por_medico.map((m) => m.c), backgroundColor: acc, borderRadius: 5, maxBarThickness: 20 }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, scales: { x: { beginAtZero: true, ticks: { color: tc, precision: 0 } }, y: { grid: { display: false }, ticks: { color: tc } } }, plugins: { legend: { display: false } } } });
        return (
          <div className="nt-charts">
            <Tarjeta ancha titulo="Actividad de notas" hint="Firmadas, borradores y anuladas" vacio={!sum(se.finalizado) && !sum(se.borrador) && !sum(se.anulado)}
              filas={[['Período', 'Firmadas', 'Borradores', 'Anuladas'], ...se.labels.map((l, i): [string, number, number, number] => [l, se.finalizado[i]!, se.borrador[i]!, se.anulado[i]!])]}>
              <Lienzo cfg={act} etiqueta="Actividad de notas por período" /></Tarjeta>
            <Tarjeta titulo="Evolución clínica" hint="Sin anuladas" vacio={!totEv} filas={[['Mejora', ev.mejora], ['Estable', ev.estable], ['Empeora', ev.empeora], ['Sin definir', ev.sin_dato]]}>
              <Lienzo cfg={dona} etiqueta={`Evolución clínica: mejora ${ev.mejora}, estable ${ev.estable}, empeora ${ev.empeora}`} />
              <span className="nt-dona-centro"><b>{nf(totEv)}</b><small>con evolución</small></span></Tarjeta>
            <Tarjeta titulo="Evolución clínica en el tiempo" hint="Mejora, estable y empeora por período" vacio={!sum(es.mejora) && !sum(es.estable) && !sum(es.empeora)}
              filas={[['Período', 'Mejora', 'Estable', 'Empeora'], ...es.labels.map((l, i): [string, number, number, number] => [l, es.mejora[i]!, es.estable[i]!, es.empeora[i]!])]}>
              <Lienzo cfg={apil} etiqueta="Evolución clínica por período" /></Tarjeta>
            <Tarjeta titulo="Médicos que firman notas" hint="Notas por médico" vacio={!s.por_medico.length} filas={s.por_medico.map((m): [string, number] => [m.nombre, m.c])}>
              <Lienzo cfg={med} etiqueta={`Notas por médico: ${s.por_medico.map((m) => `${m.nombre} ${m.c}`).join(', ')}`} /></Tarjeta>
          </div>);
      })()}
    </section>
  );
});
