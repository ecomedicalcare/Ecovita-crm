import { memo, useEffect, useRef } from 'react';
import { BarController, BarElement, CategoryScale, Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration } from 'chart.js';
import type { CitaHoyHc, ResumenHc } from '@ecovita/shared';
import { Boton, BotonEnlace, Contador, Icono, REDUCIDO, aplicarTemaChart, chartTxt, corta, nf, parseDT, usePaleta } from '@/kit';
import { enCrm } from './api';
import { hora } from './util';
import '@/kit/estilos/modulos/historia.css';

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler);
aplicarTemaChart(Chart as never);

/** Pulso clínico (consultas de hoy, hechos, 30 días, diagnósticos de 90 días) y «Atención de hoy» (citas de la Agenda). */
const Grafica = memo(function Grafica({ serie, conMias }: { serie: ResumenHc['serie']; conMias: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const g = useRef<Chart | null>(null);
  const pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const ds: ChartConfiguration['data']['datasets'] = [
      { type: 'bar', label: 'Consultas', data: serie.map((x) => x.t), backgroundColor: pal.tinte.replace(/[\d.]+\)$/, '.55)'), hoverBackgroundColor: pal.acc, borderRadius: 6, maxBarThickness: 16 },
    ];
    if (conMias) ds.push({ type: 'line', label: 'Tuyas', data: serie.map((x) => x.m), borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,.12)', tension: 0.35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2, fill: true });
    const tc = chartTxt();
    g.current?.destroy();
    g.current = new Chart(ref.current, {
      type: 'bar', data: { labels: serie.map((x) => corta(x.d)), datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 700 },
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: { x: { grid: { display: false }, ticks: { color: tc, maxTicksLimit: 8, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { color: tc, precision: 0, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } } },
      },
    });
    return () => { g.current?.destroy(); g.current = null; };
  }, [serie, conMias, pal]);
  return <canvas ref={ref} aria-label="Consultas por día" />;
});

export function Pulso({ d, medico }: { d: ResumenHc | undefined; medico: boolean }) {
  if (!d) return <div className="ck-card ck-pulse hc-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.kpi;
  const bor = medico ? k.mis_borradores : k.borradores;
  const hay = d.serie.some((x) => x.t > 0);
  const max = Math.max(1, ...d.dx.map((x) => x.v));
  const hechos: [string, string, React.ReactNode, string?][] = [
    ['calendar-range', 'var(--ck-acc)', <><b>{nf(k.semana)}</b> esta semana</>],
    ['calendar', '#2563eb', <><b>{nf(k.mes)}</b> este mes</>],
  ];
  if (medico) hechos.push(['user-round-check', '#6366f1', <><b>{nf(k.mias_hoy)}</b> tuyas hoy</>]);
  if (bor) hechos.push(['file-pen-line', '', <><b>{nf(bor)}</b> {medico ? 'borradores tuyos' : 'borradores'}</>, 'warn']);
  if (k.prox7) hechos.push(['calendar-clock', '#7c3aed', <><b>{nf(k.prox7)}</b> controles en 7 días</>]);
  if (k.vencidos) hechos.push(['calendar-x-2', '', <><b>{nf(k.vencidos)}</b> controles vencidos</>, 'warn']);
  if (k.alergias) hechos.push(['shield-alert', '', <><b>{nf(k.alergias)}</b> con alergia severa</>, 'danger']);
  hechos.push(['folder-heart', '#64748b', <><b>{nf(k.expedientes)}</b> expedientes</>]);
  return (
    <div className="ck-card ck-pulse hc-pulse">
      <span className="ck-pulse__shape" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">{medico ? 'Consultas de hoy · todo el centro' : 'Consultas de hoy'}</span>
        <span className="ck-big"><Contador valor={k.hoy} /></span>
        <div className="ck-facts">
          {hechos.map(([ico, c, t, tipo], i) => (
            <span key={i} className={`ck-fact${tipo ? ` ck-fact--${tipo}` : ''}`} style={c ? { ['--k' as string]: c } : undefined}><Icono n={ico} /> {t}</span>
          ))}
        </div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Consultas · últimos 30 días</span>
        <div className={`ck-chartbox hc-chartbox${hay ? '' : ' is-empty'}`}>
          <Grafica serie={d.serie} conMias={medico} />
          <div className="ck-chartbox__empty">Sin consultas en estos días</div>
        </div>
        <div className="ck-legend"><span style={{ ['--k' as string]: 'var(--ck-acc)' }}>Todas</span>{medico && <span style={{ ['--k' as string]: '#6366f1' }}>Tuyas</span>}</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Diagnósticos frecuentes · 90 días</span>
        <ol className="hc-dxtop">
          {d.dx.length ? d.dx.map((x, i) => (
            <li key={`${x.c}${x.n}`} style={{ ['--i' as string]: i }}>
              <div className="hc-dxtop__t"><span className="ck-code">{x.c || '—'}</span><span>{x.n}</span><b>{nf(x.v)}</b></div>
              <div className="ck-bar"><i style={{ width: `${Math.round((x.v / max) * 100)}%` }} /></div>
            </li>
          )) : <li className="hc-dxtop__empty"><Icono n="stethoscope" /> Aún no hay diagnósticos en los últimos 90 días.</li>}
        </ol>
      </div>
    </div>
  );
}

const EST: Record<string, [string, string]> = { pendiente: ['Pendiente', 'warn'], confirmada: ['Confirmada', 'info'], completada: ['Completada', 'ok'] };
export interface AccionesHoy { ver: (c: CitaHoyHc) => void; seguir: (c: CitaHoyHc) => void; abrir: (c: CitaHoyHc) => void; atender: (c: CitaHoyHc) => void }

/** Tarjetas de las citas de hoy con su acción: atender, continuar el borrador, ver la consulta o vincular el paciente. */
export function Hoy({ citas, solo, consultar, a }: { citas: CitaHoyHc[]; solo: boolean; consultar: boolean; a: AccionesHoy }) {
  const ls = solo ? citas.filter((c) => c.mia) : citas;
  if (!ls.length) return <div className="hc-hoy__empty"><Icono n="calendar-check" /> No tienes citas asignadas para hoy. Desactiva «Solo mis citas» para ver las del centro.</div>;
  const ahora = Date.now();
  return (
    <div className="hc-hoy">
      {ls.map((c, i) => {
        const t = parseDT(c.fecha);
        const tarde = !!t && t.getTime() < ahora - 30 * 60_000 && !c.consulta_id;
        const est = EST[c.estado] ?? [c.estado, ''];
        let btn: React.ReactNode = null;
        if (c.consulta_id && c.consulta_estado === 'cerrada') btn = <Boton variante="ghost" tamano="sm" icono="file-check-2" onClick={() => a.ver(c)}>Ver consulta</Boton>;
        else if (c.consulta_id) btn = <Boton variante="soft" tamano="sm" icono="file-pen-line" onClick={() => a.seguir(c)}>Continuar</Boton>;
        else if (!c.paciente_id) btn = <BotonEnlace variante="ghost" tamano="sm" icono="link" href={enCrm.cita(c.id)} target="_blank" rel="noopener">Vincular paciente</BotonEnlace>;
        else if (!consultar) btn = c.hc_id ? <Boton variante="ghost" tamano="sm" icono="folder-open" onClick={() => a.abrir(c)}>Expediente</Boton> : null;
        else btn = <Boton variante="primary" tamano="sm" icono="stethoscope" onClick={() => a.atender(c)}>{c.hc_id ? 'Atender' : 'Crear HC y atender'}</Boton>;
        return (
          <article key={c.id} className={`hc-hoyc${c.consulta_estado === 'cerrada' ? ' is-done' : ''}${tarde ? ' is-late' : ''}`} style={{ ['--i' as string]: i }}>
            <div className="hc-hoyc__h"><b>{hora(c.fecha)}</b><span className={`ck-tag ck-tag--${est[1]}`}>{est[0]}</span></div>
            <div className="hc-hoyc__n">{c.nombre || 'Paciente'}</div>
            <div className="hc-hoyc__s">{c.estudio || 'Consulta'}{c.medico_nombre ? ` · ${c.medico_nombre}` : ''}</div>
            <div className="hc-hoyc__a">{btn}</div>
          </article>
        );
      })}
    </div>
  );
}
