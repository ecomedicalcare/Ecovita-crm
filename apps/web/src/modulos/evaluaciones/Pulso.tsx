import { memo, useEffect, useRef } from 'react';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import type { PulsoEval } from '@ecovita/shared';
import { Contador, Icono, REDUCIDO, aplicarTemaChart, chartTxt, corta, nf, usePaleta } from '@/kit';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
aplicarTemaChart(Chart as never);

/**
 * Pulso de evaluaciones (evaluacion_medica.php · RONDA 12): hoy con sus hechos (atajos a pestañas), 30 días en barras
 * apiladas (finalizadas vs. borradores), salud de las vigencias de las finalizadas y empresas con más evaluaciones (90 días).
 */
const AMBAR = '#f59e0b';
const Grafica = memo(function Grafica({ serie }: { serie: PulsoEval['serie'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const g = useRef<Chart | null>(null);
  const pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const tc = chartTxt();
    g.current?.destroy();
    g.current = new Chart(ref.current, {
      type: 'bar',
      data: { labels: serie.map((x) => corta(x.d)), datasets: [
        { label: 'Finalizadas', data: serie.map((x) => x.f), backgroundColor: pal.acc, borderRadius: 5, maxBarThickness: 16, stack: 's' },
        { label: 'Borradores', data: serie.map((x) => x.b), backgroundColor: AMBAR, borderRadius: 5, maxBarThickness: 16, stack: 's' },
      ] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 700 },
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: { x: { stacked: true, grid: { display: false }, ticks: { color: tc, maxTicksLimit: 8, font: { size: 10 } } },
          y: { stacked: true, beginAtZero: true, ticks: { color: tc, precision: 0, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } } },
      },
    });
    return () => { g.current?.destroy(); g.current = null; };
  }, [serie, pal]);
  return <canvas ref={ref} aria-label="Evaluaciones por día, últimos 30 días" />;
});

const SEG = [['vigente', 'Vigentes', '#059669', ''], ['por_vencer', 'Por vencer', '#d97706', 'por_vencer'], ['vencida', 'Vencidas', '#dc2626', 'vencida'], ['sin', 'Sin vigencia', '#94a3b8', '']] as const;

interface Props { d: PulsoEval | undefined; hayEmpresas: boolean; irTab: (t: string) => void; irEmpresa: (id: number) => void }
export function Pulso({ d, hayEmpresas, irTab, irEmpresa }: Props) {
  if (!d) return <div className="ck-card ck-pulse em-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.kpi, v = d.vigencia, tot = v.vigente + v.por_vencer + v.vencida + v.sin;
  const tend = k.mes_ant ? Math.round(((k.mes - k.mes_ant) / k.mes_ant) * 100) : null;
  const hay = d.serie.some((x) => x.f || x.b), max = Math.max(1, ...d.top_empresas.map((t) => t.n));
  return (
    <div className="ck-card ck-pulse em-pulse"><span className="ck-pulse__shape" aria-hidden="true" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Evaluaciones de hoy</span>
        <span className="ck-big"><Contador valor={k.hoy} /></span>
        <div className="ck-facts">
          <span className="ck-fact ck-fact--ok"><Icono n="circle-check" /> <b>{nf(k.hoy_fin)}</b> finalizada(s) hoy</span>
          {k.borradores > 0 && <button type="button" className="ck-fact ck-fact--warn em-fact" onClick={() => irTab('borrador')}><Icono n="hourglass" /> <b>{nf(k.borradores)}</b> borrador(es) pendiente(s)</button>}
          {v.por_vencer > 0 && <button type="button" className="ck-fact ck-fact--danger em-fact" onClick={() => irTab('por_vencer')}><Icono n="calendar-clock" /> <b>{nf(v.por_vencer)}</b> por vencer</button>}
        </div>
        <div className="ck-note"><Icono n="calendar-days" /> Este mes: <b>{nf(k.mes)}</b>
          {tend !== null && <span className={`em-trend ${tend >= 0 ? 'is-up' : 'is-down'}`}><Icono n={tend >= 0 ? 'trending-up' : 'trending-down'} /> {tend >= 0 ? '+' : ''}{tend}% vs. mes anterior</span>}
          <span className="em-nw"> · Total: <b>{nf(k.total)}</b></span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Últimos 30 días</span>
        <div className={`ck-chartbox em-chartbox${hay ? '' : ' is-empty'}`}><Grafica serie={d.serie} /><div className="ck-chartbox__empty">Sin evaluaciones en estos días</div></div>
        <div className="ck-legend"><span style={{ ['--k' as string]: 'var(--ck-acc)' }}>Finalizadas</span><span style={{ ['--k' as string]: AMBAR }}>Borradores</span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Vigencia de las finalizadas</span>
        <div className="ck-meter" role="img" aria-label="Evaluaciones finalizadas por estado de vigencia">
          {SEG.map(([c, l, col]) => <i key={c} style={{ background: col, width: `${tot ? (v[c] / tot) * 100 : 0}%` }} title={`${l}: ${v[c]}`} />)}
        </div>
        <div className="ck-legend em-vigleg">
          {SEG.map(([c, l, col, t]) => t && v[c]
            ? <button type="button" key={c} className="em-legbtn" style={{ ['--k' as string]: col }} onClick={() => irTab(t)}>{l} <b>{nf(v[c])}</b></button>
            : <span key={c} style={{ ['--k' as string]: col }}>{l} <b>{nf(v[c])}</b></span>)}
        </div>
        {hayEmpresas && <>
          <span className="ck-lbl em-lbl-top">Empresas · 90 días</span>
          <ol className="em-top">
            {d.top_empresas.length ? d.top_empresas.map((t) => (
              <li key={t.id}><button type="button" className="em-top__btn" onClick={() => irEmpresa(t.id)} title={`Ver evaluaciones de ${t.nombre}`}>
                <span className="em-top__n">{t.nombre}</span><span className="ck-bar"><i style={{ width: `${Math.round((t.n / max) * 100)}%` }} /></span><b>{nf(t.n)}</b></button></li>))
              : <li className="ck-muted em-top__vacio">Sin evaluaciones de empresas en 90 días.</li>}
          </ol>
        </>}
      </div>
    </div>
  );
}
