import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { DiaMedico, Medico, OpcionesMedicos } from '@ecovita/shared';
import { BotonIcono, BotonEnlace, Cargando, Vacio, conAlfa, fecha, hace, nf, parseDT, usePaleta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { GraficaBarras } from '@/kit/graficas';
import { useConsulta } from '@/lib/consulta';
import { useAuth } from '@/auth/AuthContext';
import { claveDia, dia, enCrm } from '../api';
import { Cabeza, Caja, EstadoCita, Vacia, fechaLarga, hora, hoyIso, may } from '../piezas';
import { HORA, REJILLA_CAJAS, RENGLON, RENGLONES, RENGLON_ENLACE, SUB } from '../clases';

/**
 * «Mi día» / «Hoy»: el resumen del día (N4). Se atiende en el Consultorio: «Abrir consultorio», y cada cita o borrador
 * lleva a su consulta allí. Además, controles, documentos por firmar y 12 meses.
 */

function Barras({ serie }: { serie: DiaMedico['serie'] }) {
  const P = usePaleta();
  // dash-7 (§1i): la misma configuración de antes, dibujada con 2D · 3D y burbuja
  const cfg = useCallback(() => {

    return {
      type: 'bar',
      data: {
        labels: serie.map((x) => may(new Date(`${x.m}-01T00:00:00`).toLocaleDateString('es-DO', { month: 'short' }).replace('.', ''))),
        datasets: [{ label: 'Consultas', data: serie.map((x) => x.n), backgroundColor: String(conAlfa(P.acc, 0.55)), hoverBackgroundColor: P.acc, borderRadius: 8, maxBarThickness: 26 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
    };
  }, [serie, P]);
  return <div className="relative h-56"><GraficaBarras cfg={cfg} clave="md:consultas" etiqueta="Consultas por mes" /></div>;
}

function Cita({ c, op }: { c: DiaMedico['citas'][number]; op: OpcionesMedicos }) {
  const t = parseDT(c.fecha);
  const hecha = c.consultaEstado === 'cerrada';
  const tarde = !!t && t.getTime() < Date.now() - 30 * 60000 && !hecha;
  let btn = null;
  if (hecha && op.perm.hc && c.hcId && c.consultaId) btn = <BotonEnlace tamano="sm" icono="file-check-2" href={enCrm.consulta(c.hcId, c.consultaId)}>Ver consulta</BotonEnlace>;
  else if (c.consultaId && c.hcId) btn = <BotonEnlace tamano="sm" variante="soft" icono="file-pen-line" href={enCrm.continuar(c.hcId, c.consultaId)}>Continuar</BotonEnlace>;
  else if (c.pacienteId && op.perm.hc) btn = <BotonEnlace tamano="sm" variante="primary" icono="stethoscope" href={enCrm.atender(c.pacienteId, c.id)}>Atender</BotonEnlace>;
  else if (!c.pacienteId && op.perm.agenda) btn = <BotonEnlace tamano="sm" icono="link" href={enCrm.agenda(c.id)}>Vincular paciente</BotonEnlace>;
  return (
    <li className={cn(RENGLON, hecha && 'opacity-70')}>
      <b className={HORA}>{hora(c.fecha)}</b>
      <div className="flex min-w-36 flex-1 flex-col"><b>{c.nombre}</b><small className={SUB}>{c.estudio ?? 'Consulta'}</small></div>
      {tarde ? <Insignia tono="aviso" icono="clock">Atrasada</Insignia> : <EstadoCita e={c.estado} />}
      {btn}
    </li>
  );
}

export function Hoy({ m, op, activa }: { m: Medico; op: OpcionesMedicos; activa: boolean }) {
  const { puede } = useAuth();
  const { datos: d, error } = useConsulta(claveDia(m.id), () => dia(m.id), { activa, cadaMs: 60_000 });
  const hoy = hoyIso();
  if (error && !d) return <Vacio error icono="circle-x" titulo={error} />;
  if (!d) return <Cargando />;
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="sun" titulo={m.esMio ? 'Mi día' : 'Hoy'} sub={`${fechaLarga(hoy)} · ${nf(d.stats.citasHoy)} cita${d.stats.citasHoy === 1 ? '' : 's'} en la agenda`}
        extra={<>
          {op.perm.agenda && <BotonEnlace tamano="sm" icono="calendar-days" href={enCrm.agenda()}>Agenda</BotonEnlace>}
          {m.esMio && puede('puede_ver_consultorio') && <BotonEnlace tamano="sm" variante="primary" icono="briefcase-medical" href="/consultorio">Abrir consultorio</BotonEnlace>}
        </>} />
      <div className={REJILLA_CAJAS}>
        <Caja ico="calendar-heart" titulo="Citas de hoy" n={d.citas.length}>
          {d.citas.length ? <ul className={RENGLONES}>{d.citas.map((c) => <Cita key={c.id} c={c} op={op} />)}</ul> : <Vacia ico="coffee" txt="No hay citas asignadas para hoy." />}
        </Caja>
        <Caja ico="file-pen-line" titulo="Borradores por cerrar" n={d.borradores.length}>
          {d.borradores.length ? <ul className={RENGLONES}>{d.borradores.map((b) => (
            <li key={b.id} className="flex"><Link className={RENGLON_ENLACE} to={enCrm.continuar(b.hcId, b.id)}><b>{b.paciente}</b><small className={SUB}>{hace(b.fecha)}{b.motivo ? ` · ${b.motivo}` : ''}</small></Link></li>
          ))}</ul> : <Vacia ico="circle-check" txt="Sin borradores: todo cerrado." />}
        </Caja>
        <Caja ico="calendar-clock" titulo="Controles próximos y vencidos" n={d.controles.length}>
          {d.controles.length ? <ul className={RENGLONES}>{d.controles.map((c) => (
            <li key={c.id} className="flex items-center gap-2"><Link className={RENGLON_ENLACE} to={`/pacientes/${c.pacienteId}`}><b>{c.paciente}</b>
              <small className={cn(SUB, c.fecha < hoy && 'text-destructive-texto')}>{fecha(c.fecha)}{c.fecha < hoy ? ' · vencido' : ''}{c.dx ? ` · ${c.dx}` : ''}</small></Link>
              {c.telefono && <BotonIcono icono="phone" etiqueta={`Llamar a ${c.paciente}`} href={`tel:${c.telefono}`} />}</li>
          ))}</ul> : <Vacia ico="calendar-check" txt="No hay controles en los próximos 14 días." />}
        </Caja>
        <Caja ico="signature" titulo="Documentos por firmar" n={d.documentos.length}>
          {d.documentos.length ? <ul className={RENGLONES}>{d.documentos.map((x) => (
            <li key={`${x.clase}${x.id}`} className="flex"><Link className={RENGLON_ENLACE} to={x.clase === 'nota' ? enCrm.nota(x.id) : enCrm.evaluacion(x.id)}>
              <b>{x.clase === 'nota' ? 'Nota de evolución' : 'Evaluación'} · {x.paciente || 'Paciente'}</b><small className={SUB}>{x.codigo ?? ''}{x.fecha ? ` · ${hace(x.fecha)}` : ''}</small></Link></li>
          ))}</ul> : <Vacia ico="badge-check" txt="Nada pendiente de firma." />}
        </Caja>
        <Caja ico="chart-column" titulo="Consultas por mes · 12 meses" ancho>
          <Barras serie={d.serie} />
          {!!d.dx.length && <div className="flex flex-wrap gap-2" aria-label="Diagnósticos frecuentes">{d.dx.map((x) => <Insignia key={`${x.c}${x.n}`} tono="info">{x.c ? `${x.c} · ` : ''}{x.n} · {x.v}</Insignia>)}</div>}
        </Caja>
      </div>
    </div>
  );
}
