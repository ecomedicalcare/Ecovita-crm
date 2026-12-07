import { useEffect, useRef, useCallback } from 'react';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { ESTADOS_PACS, ESTADO_PACS, MODALIDAD_PACS, type EstadisticasPacs } from '@ecovita/shared';
import { Boton, Icono, Modal, REDUCIDO, chartTxt, coloresChart, nf, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

/** Estadísticas (PacsDashboard de pacs.js, antes «Dashboard»): totales, por estado, por modalidad, tendencia de 6 meses y por radiólogo. */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function Barras({ items }: { items: [string, number, string][] }) {
  const mx = Math.max(1, ...items.map((x) => x[1]));
  if (!items.length) return <p className="ck-muted">Sin datos.</p>;
  return <div className="px-stat__barras">{items.map(([l, n, c]) => <div key={l} className="px-stat__fila"><span>{l}</span>
    <span className="ck-bar"><i style={{ width: `${Math.round((n / mx) * 100)}%`, background: c }} /></span><b>{nf(n)}</b></div>)}</div>;
}

function Tendencia({ t }: { t: EstadisticasPacs['tendencia'] }) {
  const pal = usePaleta();
  // dash-7 (§1i): la misma configuración de antes, dibujada con 2D · 3D y burbuja
  const cfg = useCallback(() => {
    const tc = chartTxt();
    return { type: 'bar', data: { labels: t.map((x) => `${MES[Number(x.mes.slice(5)) - 1]} ${x.mes.slice(2, 4)}`),
      datasets: [{ data: t.map((x) => x.n), backgroundColor: pal.acc, borderRadius: 6, maxBarThickness: 34 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 600 }, plugins: { legend: { display: false } },
      scales: { x: { grid: { display: false }, ticks: { color: tc } }, y: { beginAtZero: true, ticks: { precision: 0, color: tc }, grid: { color: coloresChart().grid } } } } };
  }, [t, pal]);
  return <div className="px-stat__chart"><GraficaBarras cfg={cfg} clave="px:tendencia" etiqueta="Estudios por mes, últimos 6 meses" /></div>;
}

export function Estadisticas({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_STATS, api.estadisticas, { activa: abierto });
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Estadísticas de PACS" subtitulo="Todos los estudios activos" icono="chart-column" tamano="xl"
      pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      {error ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudieron cargar las estadísticas</div>
        <div className="ck-empty__s">{String(error)}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <div className="ck-apilado px-stat">
          <div className="px-stat__kpis">
            <div><span>Total de estudios</span><b>{nf(d.total)}</b></div>
            <div className="is-danger"><span>Urgentes</span><b>{nf(d.urgentes)}</b></div>
            <div className="is-warn"><span>Informes vencidos</span><b>{nf(d.vencidos)}</b></div>
            <div><span>Solicitud → informe</span><b>{nf(d.tiempo_promedio_dias)} d</b></div>
          </div>
          <div className="px-stat__grid">
            <section className="ck-card px-stat__sec"><h4><Icono n="git-commit-horizontal" /> Por estado</h4>
              <Barras items={ESTADOS_PACS.filter((k) => d.por_estado[k]).map((k) => [ESTADO_PACS[k].l, d.por_estado[k] ?? 0, ESTADO_PACS[k].color] as [string, number, string])} /></section>
            <section className="ck-card px-stat__sec"><h4><Icono n="scan" /> Por modalidad</h4>
              <Barras items={d.por_modalidad.map((m) => [`${m.modalidad} · ${MODALIDAD_PACS[m.modalidad]?.l ?? ''}`, m.n, MODALIDAD_PACS[m.modalidad]?.color ?? '#64748b'])} /></section>
          </div>
          <section className="ck-card px-stat__sec"><h4><Icono n="trending-up" /> Tendencia · últimos 6 meses</h4><Tendencia t={d.tendencia} /></section>
          <section className="ck-card px-stat__sec"><h4><Icono n="stethoscope" /> Por radiólogo</h4>
            {d.por_medico.length ? <div className="ck-filas-cont"><div className="ck-filas px-stat__tbl" role="table" aria-label="Estudios por radiólogo">
              <div className="ck-fila is-cab" role="row"><span role="columnheader">Radiólogo</span><span role="columnheader">Estudios</span><span role="columnheader">Firmados</span><span role="columnheader">Avance</span></div>
              {d.por_medico.map((m) => { const pct = m.n ? Math.round((m.firmados / m.n) * 100) : 0; return (
                <div key={m.nombre} role="row" className="ck-fila"><b>{m.nombre}</b><span>{nf(m.n)}</span><span>{nf(m.firmados)}</span>
                  <span className="px-stat__av"><span className="ck-bar"><i style={{ width: `${pct}%` }} /></span><small>{pct}%</small></span></div>); })}
            </div></div> : <p className="ck-muted">Sin estudios asignados a un radiólogo.</p>}</section>
        </div>}
    </Modal>
  );
}
