import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Boton, BotonEnlace, Icono, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';
import * as api from '../api';
import { Tarjeta } from '../empresa/piezas';
import { Agendamiento } from './Agendamiento';
import { Feriados } from './Feriados';
import { Semana } from './Semana';
import { fmtH, leerDia, minutosDia, useBorradorHor } from './useBorradorHor';
import '../empresa/empresa.css';
import './horarios.css';

/**
 * Mi empresa › Horarios y feriados = pestaña Horarios del CRM (RONDA 12c/33/44): de un vistazo (abierto ahora,
 * semana, ocupación, próximo feriado), índice de secciones, horario por día, agendamiento, pantalla de turnos y
 * feriados, con un solo «Guardar configuración» fijo abajo.
 */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function Horarios() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_HORARIOS, api.horarios, { mantener: true });
  const b = useBorradorHor(d, recargar);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && b.cambios.total) { e.preventDefault(); void b.guardar(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [b]);
  if (error && !d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />;
  if (!d || !b.dias || !b.params) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

  const activos = b.dias.filter((x) => leerDia(x).on && leerDia(x).ok);
  const cupos = activos.reduce((s, x) => s + x.max, 0), pct = cupos ? Math.min(100, Math.round((d.pulso.citas / cupos) * 100)) : 0;
  const prox = b.fer.find((f) => !f.borrar && f.activo && f.fecha >= d.pulso.hoy);
  const enDias = prox ? Math.round((Date.parse(`${prox.fecha}T00:00:00`) - Date.parse(`${d.pulso.hoy}T00:00:00`)) / 864e5) : 0;
  return (
    <>
      <section className="cfg-hero cfg-hero--4" aria-label="De un vistazo">
        <div className={`cfg-hero__main cfg-hp-ahora${d.pulso.abierto ? ' is-abierto' : ''}`}><span className="cfg-hp-pulso" aria-hidden="true" />
          <div><small>Ahora mismo</small><b>{d.pulso.abierto ? 'Abierto' : 'Cerrado'}</b>
            <span>{d.pulso.abierto ? `Cierra a las ${d.pulso.cierra}` : d.pulso.abre ? `Abre ${d.pulso.abre}` : 'Sin horario de atención'}</span></div></div>
        <div><small>Semana</small><b>{fmtH(activos.reduce((s, x) => s + minutosDia(x), 0))}</b><span>{activos.length} días de atención · {nf(cupos)} citas máx.</span></div>
        <div><small>Ocupación esta semana</small><b>{pct} %</b><span>{nf(d.pulso.citas)} de {nf(cupos)} cupos</span>
          <span className="cfg-hp-meter" role="img" aria-label={`${pct} % ocupado`}><i style={{ width: `${pct}%` }} /></span></div>
        <div><small>Próximo feriado</small>{prox ? <><b>{Number(prox.fecha.slice(8))} {MESES[Number(prox.fecha.slice(5, 7)) - 1]}</b>
          <span>{prox.nombre} · {enDias === 0 ? 'hoy' : enDias === 1 ? 'mañana' : `en ${enDias} días`}</span></> : <><b>—</b><span>No hay feriados próximos registrados</span></>}</div>
      </section>
      <nav className="cfg-hor-nav" aria-label="Secciones de Horarios">
        <a href="#cfgHorDias"><Icono n="calendar" /> Horario semanal</a><a href="#cfgHorParam"><Icono n="timer" /> Agendamiento</a>
        <a href="#cfgHorTv"><Icono n="monitor" /> Pantalla de turnos</a><a href="#cfgHorFeriados"><Icono n="calendar-range" /> Feriados</a>
      </nav>
      <Tarjeta id="cfgHorDias" icono="calendar" titulo="Horarios de atención por día" desc="Activa los días laborables y define hora de apertura, cierre y máximo de citas diarias"
        extra={<Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/agenda"><Icono n="calendar" /> Ver Agenda</Link>}>
        <Semana b={b} />
      </Tarjeta>
      <Tarjeta id="cfgHorParam" icono="timer" tinte="violet" titulo="Parámetros de agendamiento" desc="Duración de cada cita y ventana de tiempo permitida para agendar">
        <Agendamiento b={b} />
      </Tarjeta>
      <Tarjeta id="cfgHorTv" icono="monitor" titulo="Pantalla de turnos (TV o tablet de la sala de espera)" desc="Se alimenta sola de la Agenda. Se migra en la próxima ronda; por ahora se configura en el CRM.">
        <div><BotonEnlace variante="ghost" tamano="sm" icono="external-link" href={urlCrm('configuracion?tab=horarios#cfgHorTv') ?? undefined} target="_blank" rel="noopener">Abrir la pantalla de turnos en el CRM</BotonEnlace></div>
      </Tarjeta>
      <Tarjeta id="cfgHorFeriados" icono="calendar-range" tinte="amber" titulo="Feriados y días no laborables"
        desc="Días en que la clínica no atiende citas. Apagado, el feriado se conserva pero la Agenda no bloquea ese día"
        extra={<span className="cfg-fer-cnt">{b.fer.filter((f) => !f.borrar).length}</span>}>
        <Feriados b={b} d={d} />
      </Tarjeta>
      <small className="cfg-hint">{d.ultimo ? `Último cambio: ${d.ultimo.fecha}${d.ultimo.por ? ` · ${d.ultimo.por}` : ''}` : 'Sin cambios registrados desde Ecognia'}</small>
      {b.cambios.total > 0 && (
        <div className="ck-barra-fija cfg-guardar" role="region" aria-label="Cambios sin guardar">
          <span><i className="cfg-guardar__punto" /> Hay cambios sin guardar</span>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={b.descartar} disabled={b.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={b.guardando} onClick={() => void b.guardar()}>Guardar configuración</Boton>
        </div>)}
    </>
  );
}
