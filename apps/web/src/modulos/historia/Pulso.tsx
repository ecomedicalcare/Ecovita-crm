import { memo, useEffect, useRef, useCallback } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { ResumenHc } from '@ecovita/shared';
import { CajaGrafica, CeldaResumen, Codigo, Contador, Icono, sinMovimiento, Resumen, chartTxt, conAlfa, corta, nf, usePaleta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { GraficaBarras } from '@/kit/graficas';
import { AZUL, INDIGO, VIOLETA } from './colores';


/** Pulso clínico (consultas de hoy, hechos, 30 días, diagnósticos de 90 días). Las citas de hoy se atienden en el Consultorio (fcu-2). */
const Grafica = memo(function Grafica({ serie, conMias }: { serie: ResumenHc['serie']; conMias: boolean }) {
  const pal = usePaleta();
  // dash-7 (§1i): la misma configuración de antes, dibujada con 2D · 3D y burbuja
  const cfg = useCallback(() => {
    const ds: ChartConfiguration['data']['datasets'] = [
      { type: 'bar', label: conMias ? 'Todas' : 'Consultas', data: serie.map((x) => x.t), backgroundColor: pal.tinte.replace(/[\d.]+\)$/, '.55)'), hoverBackgroundColor: pal.acc, borderRadius: 6, maxBarThickness: 16 },
    ];
    if (conMias) ds.push({ type: 'line', label: 'Tuyas', data: serie.map((x) => x.m), borderColor: INDIGO, backgroundColor: String(conAlfa(INDIGO, 0.12)), tension: 0.35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2, fill: true });
    const tc = chartTxt();
    return {
      type: 'bar', data: { labels: serie.map((x) => corta(x.d)), datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 700 },
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: { x: { grid: { display: false }, ticks: { color: tc, maxTicksLimit: 8, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { color: tc, precision: 0, font: { size: 10 } } } },
      },
    };
  }, [serie, conMias, pal]);
  return <GraficaBarras cfg={cfg} clave="hc:pulso" etiqueta="Consultas por día" />;
});

export function Pulso({ d, medico }: { d: ResumenHc | undefined; medico: boolean }) {
  if (!d) return <Resumen ocupado><Cargando3 /></Resumen>;
  const k = d.kpi;
  const bor = medico ? k.mis_borradores : k.borradores;
  const hay = d.serie.some((x) => x.t > 0);
  const max = Math.max(1, ...d.dx.map((x) => x.v));
  // Cada hecho: ícono, color propio (o tono semántico) y texto
  const hechos: [string, string | Tono, React.ReactNode][] = [
    ['calendar-range', 'var(--ck-acc)', <><b>{nf(k.semana)}</b> esta semana</>],
    ['calendar', AZUL, <><b>{nf(k.mes)}</b> este mes</>],
  ];
  if (medico) hechos.push(['user-round-check', INDIGO, <><b>{nf(k.mias_hoy)}</b> tuyas hoy</>]);
  if (bor) hechos.push(['file-pen-line', 'aviso', <><b>{nf(bor)}</b> {medico ? 'borradores tuyos' : 'borradores'}</>]);
  if (k.prox7) hechos.push(['calendar-clock', VIOLETA, <><b>{nf(k.prox7)}</b> controles en 7 días</>]);
  if (k.vencidos) hechos.push(['calendar-x-2', 'aviso', <><b>{nf(k.vencidos)}</b> controles vencidos</>]);
  if (k.alergias) hechos.push(['shield-alert', 'peligro', <><b>{nf(k.alergias)}</b> con alergia severa</>]);
  hechos.push(['folder-heart', 'neutro', <><b>{nf(k.expedientes)}</b> expedientes</>]);
  const esTono = (c: string): c is Tono => ['neutro', 'ok', 'aviso', 'peligro', 'info'].includes(c);
  return (
    <Resumen>
      <CeldaResumen titulo={medico ? 'Consultas de hoy · todo el centro' : 'Consultas de hoy'}>
        <span className="text-cifra"><Contador valor={k.hoy} /></span>
        <div className="flex flex-wrap gap-2">
          {hechos.map(([ico, c, t], i) => esTono(c)
            ? <Insignia key={i} tono={c} icono={ico} className="[&_b]:tabular-nums">{t}</Insignia>
            : <Insignia key={i} color={c} icono={ico} className="[&_b]:tabular-nums">{t}</Insignia>)}
        </div>
      </CeldaResumen>
      <CeldaResumen titulo="Consultas · últimos 30 días">
        <CajaGrafica vacia={!hay} textoVacio="Sin consultas en estos días"><Grafica serie={d.serie} conMias={medico} /></CajaGrafica>
      </CeldaResumen>
      <CeldaResumen titulo="Diagnósticos frecuentes · 90 días">
        {d.dx.length ? (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {d.dx.map((x) => (
              <li key={`${x.c}${x.n}`} className="animable:animate-pac-entra">
                <div className="mb-1 flex min-w-0 items-center gap-2 text-xs">
                  <Codigo>{x.c || '—'}</Codigo><span className="min-w-0 flex-1 truncate font-semibold">{x.n}</span><b className="tabular-nums">{nf(x.v)}</b>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <i className="bg-hc-barra block h-full rounded-full" style={{ width: `${Math.round((x.v / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ol>
        ) : <p className="m-0 flex items-center gap-2 py-4 text-xs text-muted-foreground"><Icono n="stethoscope" /> Aún no hay diagnósticos en los últimos 90 días.</p>}
      </CeldaResumen>
    </Resumen>
  );
}

/** Esqueleto del pulso: tres celdas con la forma final, para que nada salte al llegar los datos. */
function Cargando3() {
  return <>{[0, 1, 2].map((i) => <div key={i} className="grid gap-3" aria-hidden="true"><i className="block h-4 w-1/2 rounded-md bg-foreground/7 animable:animate-pulse" /><i className="block h-30 rounded-lg bg-foreground/7 animable:animate-pulse" /></div>)}</>;
}
