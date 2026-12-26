import { useCallback } from 'react';
import type { DatosRep } from '@ecovita/shared';
import { Icono, conAlfa, nf, usePaleta } from '@/kit';
import { cn } from '@/lib/utils';
import { Grafica } from './Grafica';
import { GraficaBarras } from '@/kit/graficas';
import { Barras, C, Calor, DIAS, Embudo, Kpi, Leyenda, Tarjeta, Vacio, etqFecha } from './piezas';
import { KPIS, REJILLA, NOTA, SIN_DATOS, STATS, STAT } from './clases';

/** Pestañas Resumen y Citas (reportes.js › PINTAR.resumen / PINTAR.citas y sus gráficas, mismo contenido). */
const ORIGEN: Record<string, string> = { admin: 'Agendada por el personal', agenda: 'Agenda', web: 'Página web', whatsapp: 'WhatsApp', telefono: 'Teléfono', pos: 'POS', ventas: 'Factura en Ventas' };
export const origenTxt = (k: string) => ORIGEN[k] ?? k.charAt(0).toUpperCase() + k.slice(1);
/** Tono de cada hallazgo según lo que dice (azul informa, rojo alerta, verde va bien, ámbar avisa; el resto, el acento). */
const TONO_HALLAZGO: Record<string, string> = { blue: 'bg-info/9 [&_svg]:text-info-texto', red: 'bg-destructive/9 [&_svg]:text-destructive-texto', rose: 'bg-destructive/9 [&_svg]:text-destructive-texto',
  green: 'bg-ok/9 [&_svg]:text-ok-texto', amber: 'bg-aviso/9 [&_svg]:text-aviso-texto' };
const ESTADOS: [keyof typeof C, string, 'completada' | 'confirmada' | 'pendiente' | 'cancelada'][] = [['comp', 'Atendidas', 'completada'], ['conf', 'Confirmadas', 'confirmada'],
  ['pend', 'Pendientes', 'pendiente'], ['canc', 'Canceladas', 'cancelada']];

export function PanelResumen({ d }: { d: DatosRep }) {
  const pal = usePaleta().series;
  const K = d.kpis, c = d.citas, L = d.keys.map((k) => etqFecha(k, d.rango.agrupar));
  const tend = useCallback(() => ({ type: 'line' as const, data: { labels: L, datasets: ESTADOS.map(([col, t, e], i) => ({ label: t, data: c?.serie[e] ?? [], borderColor: C[col],
    backgroundColor: conAlfa(C[col], 0.18), fill: i === 0, tension: 0.38, pointRadius: 0, borderWidth: i === 0 ? 2.6 : 2, borderDash: e === 'cancelada' ? [4, 4] : [] })) },
  options: { interaction: { mode: 'index' as const, intersect: false }, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const dona = useCallback(() => ({ type: 'doughnut' as const, data: { labels: ESTADOS.map(([, t]) => t), datasets: [{ data: ESTADOS.map(([, , e]) => c?.estados[e] ?? 0),
    backgroundColor: ESTADOS.map(([col]) => C[col]), borderWidth: 0, borderRadius: 6, spacing: 3 }] }, options: { cutout: '72%', plugins: { legend: { display: false } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const kpis = [<Kpi key="a" etiqueta="Citas agendadas" icono="calendar-days" k={K.citas} />, <Kpi key="b" etiqueta="Pacientes atendidos (citas)" icono="circle-check-big" k={K.completadas} />,
    <Kpi key="c" etiqueta="Tasa de asistencia" icono="activity" k={K.asistencia} />, <Kpi key="d" etiqueta="Cancelación" icono="calendar-x" k={K.cancelacion} />,
    <Kpi key="e" etiqueta="Pacientes únicos" icono="user-check" k={K.atendidos} />, <Kpi key="f" etiqueta="Pacientes nuevos" icono="user-plus" k={K.nuevos} />,
    <Kpi key="g" etiqueta="Ingresos cobrados" icono="banknote" k={K.ingresos} />, <Kpi key="h" etiqueta="Utilidad" icono="piggy-bank" k={K.utilidad} />];
  if (!Object.keys(K).length) return <Vacio txt="Tu usuario puede abrir Reportes, pero no tiene permiso para ver citas, pacientes, médicos ni contabilidad. Pide al administrador el permiso que necesites." />;
  return <>
    <div className={KPIS}>{kpis}</div>
    {!!d.insights.length && <div className="grid grid-cols-rp-hallazgos gap-2">{d.insights.map((h) => <div key={h.txt} className={cn('flex items-start gap-2 rounded-md px-4 py-3 text-sm leading-snug text-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:flex-none', TONO_HALLAZGO[h.tono] ?? 'bg-primary/9 [&_svg]:text-primary')}><Icono n={h.icono} /><span>{h.txt}</span></div>)}</div>}
    {c && <div className={REJILLA}>
      <Tarjeta titulo="Tendencia de citas" icono="trending-up" hint={d.rango.etiqueta} span={8}>
        <Grafica cfg={tend} alto={280} etiqueta="Tendencia de citas por estado" /><Leyenda items={ESTADOS.map(([col, t]) => [C[col], t])} /></Tarjeta>
      <Tarjeta titulo="Estados" icono="pie-chart" span={4}>
        <div className="relative"><Grafica cfg={dona} alto={200} etiqueta="Citas por estado" /><div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><b className="block text-2xl">{nf(c.estados.total)}</b><span className="text-xs text-muted-foreground">citas</span></div></div>
        <Leyenda items={ESTADOS.map(([col, t, e]) => [C[col], t, c.estados[e]])} /></Tarjeta>
      <Tarjeta titulo="Embudo de la cita" icono="filter" hint="de agendada a atendida" span={5}><Embudo filas={c.embudo} /></Tarjeta>
      <Tarjeta titulo="Mapa de calor: día y hora" icono="flame" hint="sin canceladas" span={7}><Calor h={c.heat} /></Tarjeta>
    </div>}
  </>;
}

export function PanelCitas({ d }: { d: DatosRep }) {
  const pal = usePaleta().series;
  const c = d.citas, K = d.kpis, L = d.keys.map((k) => etqFecha(k, d.rango.agrupar));
  const apil = useCallback(() => ({ type: 'bar' as const, data: { labels: L, datasets: ESTADOS.map(([col, t, e]) => ({ label: t, data: c?.serie[e] ?? [], backgroundColor: C[col],
    borderRadius: 6, maxBarThickness: 26 })) }, options: { interaction: { mode: 'index' as const, intersect: false }, plugins: { legend: { display: false } },
    scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const dia = useCallback(() => ({ type: 'polarArea' as const, data: { labels: DIAS, datasets: [{ data: c?.dia_semana ?? [], backgroundColor: pal.slice(0, 7).map((x) => conAlfa(x, 0.8)), borderWidth: 0 }] },
    options: { plugins: { legend: { display: false } }, scales: { r: { ticks: { display: false } } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const ori = useCallback(() => ({ type: 'doughnut' as const, data: { labels: (c?.origen ?? []).map((o) => origenTxt(o.k)), datasets: [{ data: (c?.origen ?? []).map((o) => o.n),
    backgroundColor: pal, borderWidth: 0, borderRadius: 6, spacing: 3 }] }, options: { cutout: '68%', plugins: { legend: { display: false } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Vacio txt="No tienes permiso para ver citas." />;
  return <>
    <div className={KPIS}><Kpi etiqueta="Citas agendadas" icono="calendar-days" k={K.citas} /><Kpi etiqueta="Atendidas" icono="circle-check-big" k={K.completadas} />
      <Kpi etiqueta="Asistencia" icono="activity" k={K.asistencia} /><Kpi etiqueta="Cancelación" icono="calendar-x" k={K.cancelacion} /></div>
    <div className={REJILLA}>
      <Tarjeta titulo="Citas por estado" icono="chart-column-stacked" hint={d.rango.etiqueta} span={8}><GraficaBarras cfg={apil} clave="rep:citas-estado" etiqueta="Citas por estado en el período" formato={(v) => `${nf(v)} citas`} /><Leyenda items={ESTADOS.map(([col, t]) => [C[col], t])} /></Tarjeta>
      <Tarjeta titulo="Por día de la semana" icono="calendar-range" span={4}><Grafica cfg={dia} alto={240} etiqueta="Citas por día de la semana" />
        <Leyenda items={DIAS.map((t, i) => [pal[i]!, t, c.dia_semana[i] ?? 0])} /></Tarjeta>
      <Tarjeta titulo="Estudios más pedidos" icono="microscope" span={6}>
        <Barras filas={c.estudios.map((r) => ({ k: r.k, v: r.n, sub: r.completadas, extra: r.canceladas ? `${r.canceladas} canceladas` : undefined }))} />
        <Leyenda items={[['#14b8a6', 'Citas'], [C.comp, 'Atendidas']]} /></Tarjeta>
      <Tarjeta titulo="Cómo llegan las citas" icono="route" span={6}>
        {c.origen.length ? <><div className="relative"><Grafica cfg={ori} alto={180} etiqueta="Origen de las citas" /></div>
          <Leyenda items={c.origen.map((o, i) => [pal[i % pal.length]!, origenTxt(o.k), o.n])} /></> : <p className={SIN_DATOS}>Sin datos de origen.</p>}
        {c.anticipacion && <><div className={STATS}>{Object.entries(c.anticipacion.buckets).map(([k, v]) => <div key={k} className={STAT}><b>{nf(v)}</b><span>{k}</span></div>)}</div>
          <p className={NOTA}>Se agendan en promedio con <b>{nf(c.anticipacion.promedio, 1)} días</b> de anticipación.</p></>}
      </Tarjeta>
      <Tarjeta titulo="Mapa de calor: día y hora" icono="flame" hint={`${nf(c.proximas_7d)} citas en los próximos 7 días`} span={12}><Calor h={c.heat} /></Tarjeta>
    </div>
  </>;
}
