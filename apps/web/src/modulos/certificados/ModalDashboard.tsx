import { useEffect, useState, useCallback } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { Bandera, Boton, Cargando, Fecha, Icono, Modal, sinMovimiento, chartTxt, nf } from '@/kit';
import { conK } from './clases';
import { GraficaBarras } from '@/kit/graficas';
import { Lienzo } from '@/kit/graficas/Lienzo';
import { api } from '@/lib/api';
import { qs } from './api';
import { TIPOS } from './util';
import { infoIdioma } from './pdf/otros';

/** Dashboard de certificados (CertDashboard · dashboard_stats): rango (12 meses por defecto), KPIs, gráficas, idiomas y top 3 médicos. */
interface Stats {
  kpi_total: number; kpi_anulados: number; kpi_tasa_anulacion: number; kpi_vigencia_prom: number; kpi_por_vencer: number; kpi_vencidos: number;
  kpi_enviados_correo: number; kpi_pct_enviados: number; kpi_traducidos: number; kpi_pct_traducidos: number; dias_por_vencer: number;
  por_idioma: { idioma: string; n: number }[]; por_tipo: { tipo: string; n: number }[]; por_mes: { ym: string; n: number }[]; top_medicos: { medico: string; n: number }[];
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Color de cada cifra según su tono. */
const KPI: Record<string, string> = { ok: '#059669', warn: '#d97706', danger: '#dc2626', info: '#0284c7' };
const KPI_CAJA = 'flex flex-col gap-1 rounded-lg border border-k/18 bg-k/7 p-4 [&>b]:text-2xl [&>b]:leading-tight [&>b]:font-extrabold [&>b]:text-k [&>b]:tabular-nums [&_b_small]:text-xs [&_b_small]:font-semibold [&_b_small]:text-muted-foreground [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&>span]:text-xs [&>span]:text-muted-foreground [&_svg]:size-3.5';
const CARTA = 'rounded-lg border border-border bg-card p-4 [&>h4]:m-0 [&>h4]:mb-2 [&>h4]:flex [&>h4]:items-center [&>h4]:gap-2 [&>h4]:text-sm [&>h4_svg]:size-4 [&>h4_svg]:text-primary';
const GRAF = 'relative h-56';
const FILA = 'flex items-center gap-2 border-b border-border py-2 text-sm last:border-b-0 [&>b]:min-w-0 [&>b]:flex-1 [&>b]:truncate [&>small]:text-muted-foreground';
const VACIO = 'm-0 py-4 text-center text-sm text-muted-foreground';

export function ModalDashboard({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const hoy = new Date();
  const [desde, setDesde] = useState(iso(new Date(hoy.getFullYear(), hoy.getMonth() - 12, hoy.getDate())));
  const [hasta, setHasta] = useState(iso(hoy));
  const [d, setD] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const cargar = () => { setError(false); api<Stats>(`/api/certificados/estadisticas?${qs({ desde, hasta })}`, { cache: 'no-store' }).then(setD).catch(() => setError(true)); };
  useEffect(() => { if (abierto) cargar(); }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const kpis: [string, React.ReactNode, string, string?][] = d ? [
    ['', nf(d.kpi_total), 'Emitidos en el rango'],
    [d.kpi_tasa_anulacion > 10 ? 'danger' : 'ok', `${d.kpi_tasa_anulacion}%`, `Tasa de anulación (${d.kpi_anulados})`],
    ['', <>{d.kpi_vigencia_prom}<small> días</small></>, 'Vigencia promedio'],
    ['warn', nf(d.kpi_por_vencer), `Por vencer (≤${d.dias_por_vencer} días)`],
    ['danger', nf(d.kpi_vencidos), 'Ya vencidos (a hoy)'],
    ['info', nf(d.kpi_enviados_correo), `Enviados por correo (${d.kpi_pct_enviados}%)`],
    ['info', nf(d.kpi_traducidos), `Traducidos a otro idioma (${d.kpi_pct_traducidos}%)`, 'globe'],
  ] : [];
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Dashboard de certificados" icono="chart-column" tamano="xl" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 *:w-40 max-sm:*:flex-1">
          <Fecha aria-label="Desde" placeholder="Desde" valor={desde} max={hasta || undefined} onCambiar={setDesde} />
          <Fecha aria-label="Hasta" placeholder="Hasta" valor={hasta} min={desde || undefined} onCambiar={setHasta} />
          <Boton variante="soft" tamano="sm" icono="refresh-cw" onClick={cargar}>Aplicar</Boton>
        </div>
        {error ? <p className="m-0 py-4 text-center text-sm text-destructive-texto">No se pudieron cargar las estadísticas.</p> : !d ? <Cargando /> : <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{kpis.map(([t, n, l, ic], i) => <div key={i} style={conK(KPI[t] ?? 'var(--ck-acc)')} className={KPI_CAJA}><b>{n}</b><span>{ic && <Icono n={ic} />} {l}</span></div>)}</div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className={CARTA}><h4>Emitidos por mes</h4><div className={GRAF}><Barras d={d} /></div></div>
            <div className={CARTA}><h4>Por tipo</h4><div className={GRAF}>{d.por_tipo.length ? <Dona d={d} /> : <p className={VACIO}>Sin datos en este rango.</p>}</div></div>
          </div>
          <div className={CARTA}><h4><Icono n="globe" /> Certificados por idioma</h4>
            {d.por_idioma.length ? d.por_idioma.map((r) => { const i = infoIdioma(r.idioma); return (
              <div key={r.idioma} className={FILA}><span><Bandera pais={i.bandera} /></span><b>{i.nombre_es}</b><small>{r.n} certificado(s) · {d.kpi_total ? Math.round((r.n / d.kpi_total) * 100) : 0}%</small></div>); })
              : <p className={VACIO}>Sin datos en este rango.</p>}</div>
          <div className={CARTA}><h4><Icono n="medal" /> Top 3 médicos — más certificados emitidos</h4>
            {d.top_medicos.length ? d.top_medicos.map((m, i) => <div key={i} className={FILA}><span>{['🥇', '🥈', '🥉'][i]}</span><b>{m.medico || '—'}</b><small>{m.n} certificado(s)</small></div>)
              : <p className={VACIO}>Sin datos en este rango.</p>}</div>
        </>}
      </div>
    </Modal>
  );
}

function Barras({ d }: { d: Stats }) {
  // dash-7 (§1i): la misma configuración de antes, dibujada con 2D · 3D y burbuja
  const cfg = useCallback(() => {
    const tc = chartTxt();
    return { type: 'bar', data: { labels: d.por_mes.map((r) => r.ym), datasets: [{ label: 'Certificados emitidos', data: d.por_mes.map((r) => r.n), backgroundColor: '#0284c7', borderRadius: 6, maxBarThickness: 28, crmGradient: true } as never] },
      options: { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 700 }, plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0, color: tc } }, x: { ticks: { color: tc, font: { size: 9 } }, grid: { display: false } } } } };
  }, [d]);
  return <GraficaBarras cfg={cfg} clave="cx:mes" etiqueta="Emitidos por mes" />;
}
function Dona({ d }: { d: Stats }) {
  // arq-1: el Lienzo del kit la crea una vez y la actualiza (y sigue el tema)
  const cfg = useCallback((): ChartConfiguration => ({ type: 'doughnut', data: { labels: d.por_tipo.map((r) => TIPOS[r.tipo as 'escolar']?.corto ?? r.tipo),
    datasets: [{ data: d.por_tipo.map((r) => r.n), backgroundColor: ['#0284c7', '#16a34a', '#f59e0b', '#dc2626', '#8b5cf6', '#0891b2'] }] },
    options: { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 700 }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, padding: 8, font: { size: 10 }, color: chartTxt() } } } } }), [d]);
  return <Lienzo cfg={cfg} etiqueta="Por tipo" />;
}
