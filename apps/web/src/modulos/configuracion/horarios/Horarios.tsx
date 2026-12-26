import { useEffect } from 'react';
import { Boton, BotonEnlace, Cargando, Deslizable, Icono, Vacio, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { BarraCambios } from '../BarraCambios';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Tarjeta } from '../empresa/piezas';
import { Turnos } from '../turnos/Turnos';
import { useBorradorTv } from '../turnos/useBorradorTv';
import { ReservaEnLinea } from './ReservaEnLinea';
import { Agendamiento } from './Agendamiento';
import { Feriados } from './Feriados';
import { Recursos } from './Recursos';
import { Semana } from './Semana';
import { fmtH, leerDia, minutosDia, useBorradorHor } from './useBorradorHor';
import { AYUDA, CELDA, CELDA_PRINCIPAL, VISTAZO_4 } from '../clases';

/**
 * Mi empresa › Horarios y feriados = pestaña Horarios del CRM (RONDA 12c/33/44): de un vistazo (abierto ahora,
 * semana, ocupación, próximo feriado), índice de secciones, horario por día, agendamiento, pantalla de turnos y
 * feriados, con un solo «Guardar configuración» fijo abajo.
 */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function Horarios() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_HORARIOS, api.horarios, { mantener: true });
  const b = useBorradorHor(d, recargar);
  const { datos: dt, recargar: recargarTv } = useConsulta(api.CLAVE_TURNOS, api.turnos, { mantener: true });
  const t = useBorradorTv(dt, recargarTv);
  const total = b.cambios.total + t.cambios.length;
  // Un solo «Guardar configuración» para Horarios y la pantalla de turnos (como el formulario del CRM)
  const guardar = async () => {
    if (b.cambios.total) await b.guardar();
    if (t.cambios.length) { try { const m = await t.guardar(); if (m && !b.cambios.total) toast('ok', m); } catch (e) { toast('error', (e as Error).message); } }
  };
  const descartar = () => { b.descartar(); t.descartar(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && total) { e.preventDefault(); void guardar(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  if (error && !d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />;
  if (!d || !b.dias || !b.params) return <Cargando />;

  const activos = b.dias.filter((x) => leerDia(x).on && leerDia(x).ok);
  const cupos = activos.reduce((s, x) => s + x.max, 0), pct = cupos ? Math.min(100, Math.round((d.pulso.citas / cupos) * 100)) : 0;
  const prox = b.fer.find((f) => !f.borrar && f.activo && f.fecha >= d.pulso.hoy);
  const enDias = prox ? Math.round((Date.parse(`${prox.fecha}T00:00:00`) - Date.parse(`${d.pulso.hoy}T00:00:00`)) / 864e5) : 0;
  return (
    <>
      <section className={VISTAZO_4} aria-label="De un vistazo">
        <div className={CELDA_PRINCIPAL}><span className={cn('size-3.5 flex-none rounded-full', d.pulso.abierto ? 'bg-ok animable:animate-latido' : 'bg-muted-foreground')} aria-hidden="true" />
          <div><small>Ahora mismo</small><b>{d.pulso.abierto ? 'Abierto' : 'Cerrado'}</b>
            <span>{d.pulso.abierto ? `Cierra a las ${d.pulso.cierra}` : d.pulso.abre ? `Abre ${d.pulso.abre}` : 'Sin horario de atención'}</span></div></div>
        <div className={CELDA}><small>Semana</small><b>{fmtH(activos.reduce((s, x) => s + minutosDia(x), 0))}</b><span>{activos.length} días de atención · {nf(cupos)} citas máx.</span></div>
        <div className={CELDA}><small>Ocupación esta semana</small><b>{pct} %</b><span>{nf(d.pulso.citas)} de {nf(cupos)} cupos</span>
          <i className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${pct} % ocupado`}><i className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></i></div>
        <div className={CELDA}><small>Próximo feriado</small>{prox ? <><b>{Number(prox.fecha.slice(8))} {MESES[Number(prox.fecha.slice(5, 7)) - 1]}</b>
          <span>{prox.nombre} · {enDias === 0 ? 'hoy' : enDias === 1 ? 'mañana' : `en ${enDias} días`}</span></> : <><b>—</b><span>No hay feriados próximos registrados</span></>}</div>
      </section>
      <Deslizable como="nav" className="sticky top-18 z-20 flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card/88 p-1 backdrop-blur-md [&>a]:inline-flex [&>a]:flex-none [&>a]:items-center [&>a]:gap-1.5 [&>a]:rounded-lg [&>a]:px-3 [&>a]:py-2 [&>a]:text-sm [&>a]:font-bold [&>a]:text-muted-foreground [&>a]:no-underline [&>a:hover]:bg-primary/10 [&>a:hover]:text-foreground [&>a:focus-visible]:bg-primary/10" aria-label="Secciones de Horarios">
        <a href="#cfgHorDias"><Icono n="calendar" /> Horario semanal</a><a href="#cfgHorParam"><Icono n="timer" /> Agendamiento</a><a href="#cfgHorWeb"><Icono n="globe" /> Reserva en línea</a>
        <a href="#cfgHorTv"><Icono n="monitor" /> Pantalla de turnos</a><a href="#cfgHorFeriados"><Icono n="calendar-range" /> Feriados</a>
        <a href="#cfgHorRecursos"><Icono n="monitor" /> Salas y equipos</a>
      </Deslizable>
      <Tarjeta className="scroll-mt-34" id="cfgHorDias" icono="calendar" titulo="Horarios de atención por día" desc="Activa los días laborables y define hora de apertura, cierre y máximo de citas diarias"
        extra={<BotonEnlace variante="ghost" tamano="sm" icono="calendar" href="/agenda">Ver Agenda</BotonEnlace>}>
        <Semana b={b} />
      </Tarjeta>
      <Tarjeta className="scroll-mt-34" id="cfgHorParam" icono="timer" tinte="violet" titulo="Parámetros de agendamiento" desc="Duración de cada cita y ventana de tiempo permitida para agendar">
        <Agendamiento b={b} />
      </Tarjeta>
      <Tarjeta className="scroll-mt-34" id="cfgHorWeb" icono="globe" titulo="Reserva en línea" desc="El enlace para tus redes sociales y el script para tu página web: las citas llegan a la Agenda por confirmar">
        <ReservaEnLinea />
      </Tarjeta>
      <Tarjeta className="scroll-mt-34" id="cfgHorTv" icono="monitor" titulo="Pantalla de turnos (TV o tablet de la sala de espera)"
        desc="Se alimenta sola de la Agenda. El orden de espera es por hora de llegada («Marcar llegada»); el turno se asigna al llegar y es el mismo del ticket">
        {dt && t.aj ? <Turnos t={t} d={dt} /> : <Cargando n={2} />}
      </Tarjeta>
      <Tarjeta className="scroll-mt-34" id="cfgHorFeriados" icono="calendar-range" tinte="amber" titulo="Feriados y días no laborables"
        desc="Días en que la clínica no atiende citas. Apagado, el feriado se conserva pero la Agenda no bloquea ese día"
        extra={<span className="grid h-7 min-w-7 place-items-center rounded-full bg-muted px-2 text-sm font-extrabold">{b.fer.filter((f) => !f.borrar).length}</span>}>
        <Feriados b={b} d={d} />
      </Tarjeta>
      <Tarjeta className="scroll-mt-34" id="cfgHorRecursos" icono="monitor" tinte="violet" titulo="Salas y equipos"
        desc="El sonógrafo, el cuarto de rayos X, un consultorio… Cada ítem elige el que usa y la Agenda no da dos citas a la vez en el mismo">
        <Recursos />
      </Tarjeta>
      <small className={AYUDA}>{d.ultimo ? `Último cambio: ${d.ultimo.fecha}${d.ultimo.por ? ` · ${d.ultimo.por}` : ''}` : 'Sin cambios registrados desde Ecognia'}</small>
      {total > 0 && (
        <BarraCambios texto="Hay cambios sin guardar">
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={descartar} disabled={b.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={b.guardando} onClick={() => void guardar()}>Guardar configuración</Boton>
        </BarraCambios>)}
    </>
  );
}
