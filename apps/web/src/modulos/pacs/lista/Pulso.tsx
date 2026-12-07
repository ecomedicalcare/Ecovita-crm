import { memo, useEffect, useRef, useCallback } from 'react';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { MODALIDADES_PACS, MODALIDAD_PACS, type PulsoPacs } from '@ecovita/shared';
import { Contador, Icono, REDUCIDO, aplicarTemaChart, chartTxt, coloresChart, corta, fecha, nf, plural, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { sigla } from '../comun/piezas';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
aplicarTemaChart(Chart as never);

/**
 * Pulso del servicio (pacs.php · RONDA 12): hoy con sus hechos y la mini semana, 30 días por modalidad (barras
 * apiladas), flujo de trabajo por estado, vigencia de los informes firmados y radiólogos (90 días). Cada cifra filtra.
 */
const Grafica = memo(function Grafica({ serie }: { serie: PulsoPacs['serie'] }) {
  const pal = usePaleta();
  // dash-7 (§1i): la misma configuración de antes, dibujada con 2D · 3D y burbuja
  const cfg = useCallback(() => {
    const tc = chartTxt();
    return {
      type: 'bar',
      data: { labels: serie.map((x) => corta(x.d)), datasets: MODALIDADES_PACS.map((m) => ({ label: sigla(m), data: serie.map((x) => x[m]), backgroundColor: MODALIDAD_PACS[m].color, borderRadius: 4, maxBarThickness: 14, stack: 's' })) },
      options: { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 700 },
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false, filter: (it: { raw: unknown }) => Number(it.raw) > 0 } },
        scales: { x: { stacked: true, grid: { display: false }, ticks: { color: tc, maxTicksLimit: 8 } },
          y: { stacked: true, beginAtZero: true, ticks: { color: tc, precision: 0 }, grid: { color: coloresChart().grid } } } },
    };
  }, [serie, pal]);
  return <GraficaBarras cfg={cfg} clave="px:pulso" etiqueta="Estudios por día y modalidad, últimos 30 días" />;
});

const FLUJO = [['solicitado', 'Solicitados', 'var(--ck-info)'], ['en_proceso', 'En proceso', 'var(--ck-warn)'], ['completado', 'Por informar', 'var(--ck-acc)'], ['informado', 'Informados', 'var(--ck-ok)'], ['entregado', 'Entregados', 'var(--ck-muted)']] as const;
const VIG = [['vigente', 'Vigentes', 'var(--ck-ok)'], ['por_vencer', 'Vencen en 30 días', 'var(--ck-warn)'], ['vencido', 'Vencidos', 'var(--ck-danger)']] as const;
const DIAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

interface Props { d: PulsoPacs | undefined; irTab: (t: string) => void; urgentes: () => void; vigencia: (v: string) => void; medico: (id: number) => void }
export function PulsoPacs({ d, irTab, urgentes, vigencia, medico }: Props) {
  if (!d) return <div className="ck-card ck-pulse px-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.kpi, v = d.vigencia, tot = v.vigente + v.por_vencer + v.vencido;
  const tend = k.mes_ant ? Math.round(((k.mes - k.mes_ant) / k.mes_ant) * 100) : null;
  const prom = k.horas_prom > 0 ? (k.horas_prom >= 48 ? `${nf(Math.round((k.horas_prom / 24) * 10) / 10)} días` : `${nf(k.horas_prom)} h`) : '—';
  const sem = d.serie.slice(-7).map((x) => ({ d: x.d, n: MODALIDADES_PACS.reduce((a, m) => a + x[m], 0) })), maxS = Math.max(1, ...sem.map((x) => x.n));
  const maxF = Math.max(1, ...FLUJO.map(([t]) => d.tabs[t])), maxT = Math.max(1, ...d.top.map((t) => t.n));
  const hay = d.serie.some((x) => MODALIDADES_PACS.some((m) => x[m]));
  return (
    <div className="ck-card ck-pulse px-pulse"><span className="ck-pulse__shape" aria-hidden="true" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Estudios de hoy</span>
        <span className="ck-big"><Contador valor={k.hoy} /></span>
        <div className="ck-facts">
          {k.hoy_urgentes ? <span className="ck-fact ck-fact--danger"><Icono n="siren" /> <b>{nf(k.hoy_urgentes)}</b> {k.hoy_urgentes === 1 ? 'urgente' : 'urgentes'} hoy</span>
            : <span className="ck-fact ck-fact--ok"><Icono n="circle-check" /> Sin urgencias nuevas hoy</span>}
          {k.por_informar > 0 && <button type="button" className="ck-fact ck-fact--warn px-fact" onClick={() => irTab('completado')}><Icono n="file-pen-line" /> <b>{nf(k.por_informar)}</b> por informar</button>}
          {k.urgentes > 0 && <button type="button" className="ck-fact ck-fact--danger px-fact" onClick={urgentes}><Icono n="siren" /> <b>{nf(k.urgentes)}</b> {k.urgentes === 1 ? 'urgente activo' : 'urgentes activos'}</button>}
          {k.sin_asignar > 0 && <span className="ck-fact"><Icono n="user-round-x" /> <b>{nf(k.sin_asignar)}</b> sin radiólogo</span>}
        </div>
        <div className="px-week" aria-label="Estudios de los últimos 7 días"><small className="px-week__t">Últimos 7 días · <b>{nf(sem.reduce((a, x) => a + x.n, 0))}</b></small>
          <div className="px-week__cols">{sem.map((x, i) => <span key={x.d} className={`px-week__c${i === sem.length - 1 ? ' is-hoy' : ''}`} title={`${fecha(x.d)}: ${plural(x.n, 'estudio')}`}>
            <i style={{ ['--h' as string]: `${x.n ? Math.max(10, Math.round((x.n / maxS) * 100)) : 4}%` }} /><b>{x.n || ''}</b><small>{DIAS[new Date(`${x.d}T12:00:00`).getDay()]}</small></span>)}</div></div>
        <div className="ck-note"><Icono n="calendar-days" /> Este mes: <b>{nf(k.mes)}</b>
          {tend !== null && <span className={`px-trend ${tend >= 0 ? 'is-up' : 'is-down'}`}><Icono n={tend >= 0 ? 'trending-up' : 'trending-down'} /> {tend >= 0 ? '+' : ''}{tend}%</span>}
          <span className="px-nw"><Icono n="timer" /> Solicitud → firma: <b>{prom}</b></span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Últimos 30 días por modalidad</span>
        <div className={`ck-chartbox px-chartbox${hay ? '' : ' is-empty'}`}><Grafica serie={d.serie} /><div className="ck-chartbox__empty">Sin estudios en estos días</div></div>
        <span className="ck-lbl px-lbl2">Flujo de trabajo</span>
        <div className="px-flow" role="list">{FLUJO.map(([t, l, c]) => <button key={t} type="button" role="listitem" className="px-flow__it" title={`Ver ${l.toLowerCase()}`} onClick={() => irTab(t)}
          style={{ ['--k' as string]: c, ['--h' as string]: `${Math.max(8, Math.round((d.tabs[t] / maxF) * 100))}%` }}><span className="px-flow__bar"><i /></span><b>{nf(d.tabs[t])}</b><small>{l}</small></button>)}</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Vigencia de los informes</span>
        <div className="ck-meter" role="img" aria-label="Informes firmados por vigencia">{VIG.map(([c, l, col]) => <i key={c} style={{ background: col, width: `${tot ? (v[c] / tot) * 100 : 0}%` }} title={`${l}: ${v[c]}`} />)}</div>
        <div className="ck-legend px-vigleg">{VIG.map(([c, l, col]) => v[c]
          ? <button type="button" key={c} className="px-legbtn" style={{ ['--k' as string]: col }} onClick={() => vigencia(c)}>{l} <b>{nf(v[c])}</b></button>
          : <span key={c} style={{ ['--k' as string]: col }}>{l} <b>0</b></span>)}</div>
        <span className="ck-lbl px-lbl2">Radiólogos · 90 días</span>
        <ol className="px-top">{d.top.length ? d.top.map((t) => <li key={t.id}><button type="button" className="px-top__btn" title={`Ver estudios de ${t.nombre}`} onClick={() => medico(t.id)}>
          <span className="px-top__n">{t.nombre}</span><span className="ck-bar"><i style={{ width: `${Math.round((t.n / maxT) * 100)}%` }} /></span><b>{nf(t.n)}</b><small>{nf(t.firmados)} firm.</small></button></li>)
          : <li className="ck-muted px-top__vacio">Sin estudios asignados en 90 días.</li>}</ol>
      </div>
    </div>
  );
}
