import { useCallback } from 'react';
import type { DatosRep } from '@ecovita/shared';
import { iniciales, nf, usePaleta } from '@/kit';
import { Grafica } from './Grafica';
import { GraficaBarras } from '@/kit/graficas';
const rdLocal = (v: number) => `RD$ ${v.toLocaleString('es-DO', { maximumFractionDigits: 0 })}`;
import { Barras, C, Kpi, Leyenda, Tarjeta, Vacio, corto, etqFecha, rd, Anillo } from './piezas';
import { KPIS, REJILLA, NOTA, SIN_DATOS, STATS, STAT, STAT_ALERTA } from './clases';
import { cn } from '@/lib/utils';

/** Pestañas Pacientes, Médicos y Finanzas (reportes.js › PINTAR y GRAF, mismo contenido; Finanzas con la fuente única). */
const SEXO = ['#ec4899', '#3b82f6', '#94a3b8'];
/** Parte un nombre en líneas de hasta 14 caracteres (Chart.js dibuja cada elemento del arreglo en su línea). */
const partir = (t: string) => t.split(' ').reduce<string[]>((a, w) => { const u = a.length - 1; if (u >= 0 && (a[u]! + ' ' + w).length <= 14) a[u] += ` ${w}`; else a.push(w); return a; }, []);

export function PanelPacientes({ d }: { d: DatosRep }) {
  const pal = usePaleta().series;
  const p = d.pacientes, r = p?.recurrencia, tot = r ? r.nuevos + r.recurrentes : 0;
  const nue = useCallback(() => ({ type: 'bar' as const, data: { labels: d.keys.map((k) => etqFecha(k, d.rango.agrupar)), datasets: [{ label: 'Pacientes nuevos', data: p?.nuevos_serie ?? [],
    backgroundColor: pal[0], borderRadius: 8, maxBarThickness: 28 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const rec = useCallback(() => ({ type: 'doughnut' as const, data: { labels: ['Primera vez', 'Ya habían venido'], datasets: [{ data: [r?.nuevos ?? 0, r?.recurrentes ?? 0],
    backgroundColor: ['#06b6d4', '#14b8a6'], borderWidth: 0, borderRadius: 6, spacing: 3 }] }, options: { rotation: -90, circumference: 180, cutout: '70%', plugins: { legend: { display: false } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const edad = useCallback(() => ({ type: 'bar' as const, data: { labels: Object.keys(p?.edad ?? {}), datasets: [{ label: 'Pacientes', data: Object.values(p?.edad ?? {}),
    backgroundColor: pal[1], borderRadius: 10, maxBarThickness: 44 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const sexo = useCallback(() => ({ type: 'doughnut' as const, data: { labels: Object.keys(p?.sexo ?? {}), datasets: [{ data: Object.values(p?.sexo ?? {}), backgroundColor: SEXO,
    borderWidth: 0, borderRadius: 6, spacing: 3 }] }, options: { cutout: '68%', plugins: { legend: { display: false } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Vacio txt="No tienes permiso para ver pacientes." />;
  return <>
    <div className={KPIS}>
      <Kpi etiqueta="Pacientes activos" icono="users" k={{ v: p.activos, prev: null, delta: null, serie: null, fmt: 'num', inv: false }} nota="Total en el sistema (no depende del período)" />
      <Kpi etiqueta="Registrados en el período" icono="user-plus" k={d.kpis.nuevos} />
      <Kpi etiqueta="Atendidos en el período" icono="user-check" k={d.kpis.atendidos} />
      {r && <Kpi etiqueta="Ya habían venido" icono="repeat" k={{ v: tot ? Math.round((r.recurrentes / tot) * 1000) / 10 : 0, prev: null, delta: null, serie: null, fmt: 'pct', inv: false }}
        nota={`${r.recurrentes} de ${tot} pacientes atendidos`} />}
    </div>
    <div className={REJILLA}>
      <Tarjeta titulo="Pacientes nuevos" icono="user-plus" hint={d.rango.etiqueta} span={8}><GraficaBarras cfg={nue} clave="rep:nuevos" etiqueta="Pacientes nuevos en el período" /></Tarjeta>
      <Tarjeta titulo="Primera vez y recurrentes" icono="repeat" span={4}>{r && tot ? <><Grafica cfg={rec} alto={170} etiqueta="Primera vez contra recurrentes" />
        <Leyenda items={[['#06b6d4', 'Primera vez', r.nuevos], ['#14b8a6', 'Ya habían venido', r.recurrentes]]} /></> : <p className={SIN_DATOS}>Sin pacientes atendidos en el período.</p>}</Tarjeta>
      <Tarjeta titulo="Por edad" icono="cake" hint="pacientes activos" span={7}><GraficaBarras cfg={edad} clave="rep:edad" etiqueta="Pacientes por edad" /></Tarjeta>
      <Tarjeta titulo="Por sexo" icono="venus-and-mars" span={5}><Grafica cfg={sexo} alto={190} etiqueta="Pacientes por sexo" />
        <Leyenda items={Object.entries(p.sexo).map(([k, v], i) => [SEXO[i]!, k, v])} /></Tarjeta>
    </div>
  </>;
}

export function PanelMedicos({ d }: { d: DatosRep }) {
  const pal = usePaleta().series;
  const m = d.medicos, F = d.permisos.finanzas;
  const bar = useCallback(() => ({ type: 'bar' as const, data: { labels: (m?.lista ?? []).map((x) => x.nombre), datasets: [
    { label: 'Citas', data: (m?.lista ?? []).map((x) => x.citas), backgroundColor: C.conf, borderRadius: 7, maxBarThickness: 16 },
    { label: 'Atendidas', data: (m?.lista ?? []).map((x) => x.completadas), backgroundColor: C.comp, borderRadius: 7, maxBarThickness: 16 }] },
  options: { indexAxis: 'y', interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true },
    // nada cortado: el nombre del médico baja de línea en vez de cortarse en el celular
    y: { grid: { display: false }, ticks: { callback: (_v: unknown, i: number) => partir((m?.lista ?? [])[i]?.nombre ?? '') } } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <Vacio txt="No tienes permiso para ver médicos." icono="stethoscope" />;
  if (!m.lista.length) return <Vacio txt="Ningún médico tiene citas en este período." icono="stethoscope" />;
  return <div className={REJILLA}>
    <Tarjeta titulo="Ranking de médicos" icono="trophy" hint="el anillo es la asistencia" span={6}>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">{m.lista.map((x, i) => (
        <li key={x.nombre} className="grid grid-cols-rp-ranking items-center gap-2 rounded-xl bg-k/6 px-2 py-2" style={{ ['--k' as string]: pal[i % pal.length] }}>
          <span className={cn('w-6 text-center font-extrabold', i < 3 ? 'text-k' : 'text-muted-foreground')}>{i + 1}</span><span className="grid size-9 place-items-center rounded-full bg-k text-xs font-bold text-white" aria-hidden="true">{iniciales(x.nombre.replace(/^Dra?\.\s*/, ''))}</span>
          <span className="flex min-w-0 flex-col"><b className="wrap-anywhere">{x.nombre}</b><small className="text-xs text-muted-foreground wrap-anywhere"><b>{nf(x.citas)}</b> citas · <b>{nf(x.completadas)}</b> atendidas · <b>{nf(x.pacientes)}</b> pacientes{F && x.ingresos !== null ? <> · <b>{rd(x.ingresos)}</b> cobrado</> : null}</small></span>
          <Anillo p={x.asistencia} />
        </li>))}
      </ol>
      {!!m.sin_medico && <p className={NOTA}>{nf(m.sin_medico)} cita(s) del período sin médico asignado.</p>}
      {F && <p className={NOTA}>«Cobrado» es la producción de cada médico: lo cobrado repartido por estudio, igual que el recibo de cierre.</p>}
    </Tarjeta>
    <Tarjeta titulo="Citas y atendidas por médico" icono="chart-bar" span={6}><GraficaBarras cfg={bar} clave="rep:medicos" etiqueta="Citas y atendidas por médico" />
      <Leyenda items={[[C.conf, 'Citas'], [C.comp, 'Atendidas']]} /></Tarjeta>
  </div>;
}

export function PanelFinanzas({ d }: { d: DatosRep }) {
  const pal = usePaleta().series;
  const f = d.finanzas, K = d.kpis, L = d.keys.map((k) => etqFecha(k, d.rango.agrupar));
  const flujo = useCallback(() => ({ type: 'bar' as const, data: { labels: L, datasets: [
    { type: 'bar', label: 'Ingresos', data: f?.serie.ingresos ?? [], backgroundColor: C.ing, borderRadius: 7, maxBarThickness: 22, order: 2 },
    { type: 'bar', label: 'Gastos', data: f?.serie.gastos ?? [], backgroundColor: C.gas, borderRadius: 7, maxBarThickness: 22, order: 2 },
    { type: 'line', label: 'Utilidad', data: f?.serie.neto ?? [], borderColor: C.neto, backgroundColor: C.neto, borderWidth: 2.4, tension: 0.35, pointRadius: 0, order: 1 }] },
  options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c: { dataset: { label: string }; parsed: { y: number } }) => ` ${c.dataset.label}: ${rd(c.parsed.y)}` } } },
    scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: (v: number) => corto(v) } } } } }), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const dona = (xs: { k: string; t: number }[], desde: number) => () => ({ type: 'doughnut' as const, data: { labels: xs.map((x) => x.k), datasets: [{ data: xs.map((x) => x.t),
    backgroundColor: xs.map((_, i) => pal[(i + desde) % pal.length]), borderWidth: 0, borderRadius: 6, spacing: 3 }] }, options: { cutout: '68%', plugins: { legend: { display: false } } } });
  const met = useCallback(dona(f?.metodos ?? [], 0), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const con = useCallback(dona(f?.por_concepto ?? [], 4), [d, pal]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return <Vacio txt="No tienes permiso para ver finanzas (pide «Ver contabilidad»)." />;
  return <>
    <div className={KPIS}><Kpi etiqueta="Ingresos cobrados" icono="banknote" k={K.ingresos} nota="Agenda, Ventas y POS (igual que el recibo de cierre)" />
      <Kpi etiqueta="Gastos" icono="receipt" k={K.gastos} nota="Contabilidad › Gastos" /><Kpi etiqueta="Utilidad" icono="piggy-bank" k={K.utilidad} />
      <Kpi etiqueta="Ticket promedio" icono="ticket" k={K.ticket} nota="Por cobro" /></div>
    <div className={REJILLA}>
      <Tarjeta titulo="Ingresos contra gastos" icono="chart-candlestick" hint={d.rango.etiqueta} span={8}><GraficaBarras cfg={flujo} clave="rep:flujo" etiqueta="Ingresos, gastos y utilidad del período" formato={rdLocal} />
        <Leyenda items={[[C.ing, 'Ingresos'], [C.gas, 'Gastos'], [C.neto, 'Utilidad']]} /></Tarjeta>
      <Tarjeta titulo="Salud del período" icono="heart-pulse" span={4}>
        <div className={STATS}>
          {f.margen !== null && <div className={STAT}><b>{nf(f.margen, 1)} %</b><span>Margen</span></div>}
          <div className={STAT}><b>{rd(f.descuentos)}</b><span>Descuentos dados</span></div>
          <div className={cn(STAT, f.sin_cobro.n > 0 && STAT_ALERTA)}><b>{nf(f.sin_cobro.n)}</b><span>Atendidas sin cobrar ({rd(f.sin_cobro.t)}, no suman)</span></div>
        </div>
        {!!f.metodos.length && <><Grafica cfg={met} alto={170} etiqueta="Cobrado por método de pago" /><Leyenda items={f.metodos.map((x, i) => [pal[i % pal.length]!, x.k, rd(x.t)])} /></>}
      </Tarjeta>
      <Tarjeta titulo="Gastos por concepto" icono="receipt" span={6}>{f.por_concepto.length ? <><Grafica cfg={con} alto={190} etiqueta="Gastos por concepto" />
        <Leyenda items={f.por_concepto.map((x, i) => [pal[(i + 4) % pal.length]!, x.k, rd(x.t)])} /></> : <p className={SIN_DATOS}>Sin gastos en este período.</p>}</Tarjeta>
      <Tarjeta titulo="Ingresos por servicio" icono="layers" hint="producción por estudio" span={6}>
        <Barras dinero filas={f.servicios.map((s) => ({ k: s.k, v: s.t, extra: `${nf(s.n)} cobro${s.n === 1 ? '' : 's'}` }))} /></Tarjeta>
    </div>
  </>;
}
