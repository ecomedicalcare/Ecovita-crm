import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import type { DiaMedico, Medico, OpcionesMedicos } from '@ecovita/shared';
import { BotonEnlace, Icono, Vacio, aplicarTemaChart, conAlfa, fecha, hace, nf, parseDT, usePaleta } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveDia, dia, enCrm } from '../api';
import { Cabeza, Caja, EstadoCita, Vacia, fechaLarga, hora, hoyIso, may } from '../piezas';

/** «Mi día» / «Hoy» (accion=consultorio): citas para atender, borradores, controles, documentos por firmar y 12 meses. */
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
aplicarTemaChart(Chart as never);

function Barras({ serie }: { serie: DiaMedico['serie'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const P = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const g = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: serie.map((x) => may(new Date(`${x.m}-01T00:00:00`).toLocaleDateString('es-DO', { month: 'short' }).replace('.', ''))),
        datasets: [{ label: 'Consultas', data: serie.map((x) => x.n), backgroundColor: String(conAlfa(P.acc, 0.55)), hoverBackgroundColor: P.acc, borderRadius: 8, maxBarThickness: 26 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
    });
    return () => g.destroy();
  }, [serie, P]);
  return <div className="md-chart"><canvas ref={ref} aria-label="Consultas por mes" /></div>;
}

function Cita({ c, op }: { c: DiaMedico['citas'][number]; op: OpcionesMedicos }) {
  const t = parseDT(c.fecha);
  const hecha = c.consultaEstado === 'cerrada';
  const tarde = !!t && t.getTime() < Date.now() - 30 * 60000 && !hecha;
  let btn = null;
  if (hecha && op.perm.hc && c.hcId && c.consultaId) btn = <BotonEnlace tamano="sm" icono="file-check-2" href={enCrm.consulta(c.hcId, c.consultaId)} target="_blank">Ver consulta</BotonEnlace>;
  else if (c.consultaId && c.hcId) btn = <BotonEnlace tamano="sm" variante="soft" icono="file-pen-line" href={enCrm.consulta(c.hcId, c.consultaId)} target="_blank">Continuar</BotonEnlace>;
  else if (c.pacienteId && op.perm.hc) btn = <BotonEnlace tamano="sm" variante="primary" icono="stethoscope" href={enCrm.atender(c.pacienteId, c.id)} target="_blank">Atender</BotonEnlace>;
  else if (!c.pacienteId && op.perm.agenda) btn = <BotonEnlace tamano="sm" icono="link" href={enCrm.agenda(c.id)} target="_blank">Vincular paciente</BotonEnlace>;
  return (
    <li className={`md-cita${hecha ? ' is-done' : ''}${tarde ? ' is-late' : ''}`}>
      <b className="md-cita__h">{hora(c.fecha)}</b>
      <div className="md-cita__t"><b>{c.nombre}</b><small>{c.estudio ?? 'Consulta'}</small></div>
      <EstadoCita e={c.estado} />
      {btn}
    </li>
  );
}

export function Hoy({ m, op, activa }: { m: Medico; op: OpcionesMedicos; activa: boolean }) {
  const { datos: d, error } = useConsulta(claveDia(m.id), () => dia(m.id), { activa, cadaMs: 60_000 });
  const hoy = hoyIso();
  if (error && !d) return <Vacio error icono="circle-x" titulo={error} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  return (
    <>
      <Cabeza ico="sun" titulo={m.esMio ? 'Mi día' : 'Hoy'} sub={`${fechaLarga(hoy)} · ${nf(d.stats.citasHoy)} cita${d.stats.citasHoy === 1 ? '' : 's'} en la agenda`}
        extra={op.perm.agenda && <BotonEnlace tamano="sm" icono="calendar-days" href={enCrm.agenda()} target="_blank">Agenda</BotonEnlace>} />
      <div className="md-hoy">
        <Caja ico="calendar-heart" titulo="Citas de hoy" n={d.citas.length}>
          {d.citas.length ? <ul className="md-citas">{d.citas.map((c) => <Cita key={c.id} c={c} op={op} />)}</ul> : <Vacia ico="coffee" txt="No hay citas asignadas para hoy." />}
        </Caja>
        <Caja ico="file-pen-line" titulo="Borradores por cerrar" n={d.borradores.length}>
          {d.borradores.length ? <ul className="md-mini">{d.borradores.map((b) => (
            <li key={b.id}><a href={enCrm.consulta(b.hcId, b.id)} target="_blank" rel="noopener"><b>{b.paciente}</b><small>{hace(b.fecha)}{b.motivo ? ` · ${b.motivo}` : ''}</small></a></li>
          ))}</ul> : <Vacia ico="circle-check" txt="Sin borradores: todo cerrado." />}
        </Caja>
        <Caja ico="calendar-clock" titulo="Controles próximos y vencidos" n={d.controles.length}>
          {d.controles.length ? <ul className="md-mini">{d.controles.map((c) => (
            <li key={c.id} className={c.fecha < hoy ? 'is-venc' : ''}><Link to={`/pacientes/${c.pacienteId}`}><b>{c.paciente}</b>
              <small>{fecha(c.fecha)}{c.fecha < hoy ? ' · vencido' : ''}{c.dx ? ` · ${c.dx}` : ''}</small></Link>
              {c.telefono && <a className="ck-iconbtn" href={`tel:${c.telefono}`} aria-label={`Llamar a ${c.paciente}`}><Icono n="phone" /></a>}</li>
          ))}</ul> : <Vacia ico="calendar-check" txt="No hay controles en los próximos 14 días." />}
        </Caja>
        <Caja ico="signature" titulo="Documentos por firmar" n={d.documentos.length}>
          {d.documentos.length ? <ul className="md-mini">{d.documentos.map((x) => (
            <li key={`${x.tipo}${x.id}`}><a href={x.tipo === 'nota' ? enCrm.nota(x.evaluacionId ?? 0) : enCrm.evaluacion(x.id)} target="_blank" rel="noopener">
              <b>{x.tipo === 'nota' ? 'Nota de evolución' : 'Evaluación'} · {x.paciente || 'Paciente'}</b><small>{x.codigo ?? ''}{x.fecha ? ` · ${hace(x.fecha)}` : ''}</small></a></li>
          ))}</ul> : <Vacia ico="badge-check" txt="Nada pendiente de firma." />}
        </Caja>
        <Caja ico="chart-column" titulo="Consultas por mes · 12 meses" ancho>
          <Barras serie={d.serie} />
          {!!d.dx.length && <div className="md-dxtop">{d.dx.map((x) => <span key={`${x.c}${x.n}`} className="ck-tag ck-tag--info">{x.c ? `${x.c} · ` : ''}{x.n} <b>{x.v}</b></span>)}</div>}
        </Caja>
      </div>
    </>
  );
}
