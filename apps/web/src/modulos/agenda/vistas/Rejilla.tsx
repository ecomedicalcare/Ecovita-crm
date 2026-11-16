import { useEffect, useRef, useState } from 'react';
import { useArrastre } from './arrastre';
import type { CitaAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { colorDe, estudiosTxt, h12, hhmm, minutos, nombreEstado, solapes } from '../util';

/**
 * Rejilla de horas (Semana, Día y Día por médico): una columna por día o por médico, las citas en su hora con su duración
 * (las que se cruzan, lado a lado), la línea de «ahora», las horas fuera del horario y la pausa sombreadas.
 */
export interface Columna { clave: string; fecha: string; medico?: number | null; titulo: React.ReactNode; sub?: React.ReactNode; citas: CitaAgenda[]; inactiva?: boolean; esHoy?: boolean; rango?: [string, string]; pausa?: readonly [string, string] | null }
interface Props {
  columnas: Columna[]; inicio: string; fin: string; slot: number; abrir: (c: CitaAgenda, el?: HTMLElement) => void; clase?: string;
  /** Clic (o arrastrar para marcar el rango) en un hueco: nueva cita a esa hora (y con ese médico en la vista Médicos). */
  crear?: (fecha: string, hora: string, medico: number | null, dur?: number) => void;
  /** Soltar una cita arrastrada en otra hora / día / médico, o estirarla (dur). */
  mover?: (c: CitaAgenda, fecha: string, hora: string, medico: number | null, dur?: number) => Promise<boolean> | void;
}
const PX = 64; // alto de una hora

export function Rejilla({ columnas, inicio, fin, slot, abrir, clase = '', crear, mover }: Props) {
  // Rango visible: el horario, ampliado si hay citas antes o después
  const todas = columnas.flatMap((c) => c.citas).filter((c) => c.hora);
  let ini = Math.floor(minutos(inicio) / 60) * 60;
  let finM = Math.ceil(minutos(fin) / 60) * 60;
  for (const c of todas) { ini = Math.min(ini, Math.floor(minutos(c.hora!) / 60) * 60); finM = Math.max(finM, Math.ceil((minutos(c.hora!) + c.duracion) / 60) * 60); }
  const horas = Array.from({ length: (finM - ini) / 60 }, (_, i) => ini + i * 60);
  const y = (min: number) => ((min - ini) / 60) * PX;
  const [ahora, setAhora] = useState(() => minutosRd());
  useEffect(() => { const t = window.setInterval(() => setAhora(minutosRd()), 60_000); return () => window.clearInterval(t); }, []);
  const caja = useRef<HTMLDivElement>(null);
  // Al abrir, se desplaza a la hora actual (o al inicio del horario)
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const destino = columnas.some((c) => c.esHoy) ? y(ahora) - 120 : y(minutos(inicio)) - 16;
    el.scrollTop = Math.max(0, destino);
  }, [columnas.length, inicio]); // eslint-disable-line react-hooks/exhaustive-deps
  const sinHora = columnas.some((c) => c.citas.some((x) => !x.hora));
  const arr = useArrastre({ ini, finM, slot, px: PX, columnas, mover, crear });
  const editable = (c: CitaAgenda) => !!mover && ['pendiente', 'confirmada'].includes(c.estado) && !c.hora_inicio_atencion;
  return (
    <div className={`ag-rej ${clase}`} style={{ ['--cols' as string]: columnas.length, ['--px' as string]: `${PX}px` }}>
      <div className="ag-rej__cab">
        <span />
        {columnas.map((c) => <div key={c.clave} data-col={c.clave} className={`ag-rej__col-h${c.esHoy ? ' is-hoy' : ''}${c.inactiva ? ' is-off' : ''}`}>{c.titulo}{c.sub && <small>{c.sub}</small>}</div>)}
      </div>
      {sinHora && (
        <div className="ag-rej__sinhora">
          <span className="ag-rej__gut">Sin hora</span>
          {columnas.map((c) => <div key={c.clave}>{c.citas.filter((x) => !x.hora).map((x) => <Bloque key={x.id} c={x} abrir={abrir} plano />)}</div>)}
        </div>
      )}
      <div className="ag-rej__cuerpo" ref={caja}>
        <div className="ag-rej__horas" style={{ height: horas.length * PX }}>
          {horas.map((h) => <span key={h} style={{ top: y(h) }}>{h12(hhmm(h)).replace(':00', '')}</span>)}
        </div>
        {columnas.map((col) => {
          const lay = solapes(col.citas);
          const r: [number, number] | null = col.rango ? [minutos(col.rango[0]), minutos(col.rango[1])] : null;
          return (
            <div key={col.clave} data-col={col.clave} className={`ag-rej__col${col.inactiva ? ' is-off' : ''}${col.esHoy ? ' is-hoy' : ''}${crear ? ' is-creable' : ''}`} style={{ height: horas.length * PX }}
              title={crear ? 'Clic en un espacio libre para agendar (o arrastra para marcar el rango)' : undefined}
              onPointerDown={(e) => { if (crear && !(e.target as HTMLElement).closest('.ag-bloque')) arr.empezar(e, 'crear', null, col, arr.minDe(e.clientY, e.currentTarget.getBoundingClientRect().top)); }}
              onClick={(e) => { if (crear && !arr.recienArrastro() && !(e.target as HTMLElement).closest('.ag-bloque')) crear(col.fecha, hhmm(arr.minDe(e.clientY, e.currentTarget.getBoundingClientRect().top)), col.medico ?? null); }}>
              {arr.fant?.col === col.clave && <i className={`ag-arr-fant${arr.fant.bloq ? ' is-bloq' : ''}`} style={{ top: y(arr.fant.min), height: Math.max(14, (arr.fant.dur / 60) * PX - 2) }}>{arr.fant.txt}</i>}
              {horas.map((h) => <i key={h} className="ag-rej__linea" style={{ top: y(h) }} />)}
              {slot < 60 && horas.map((h) => <i key={`m${h}`} className="ag-rej__linea is-media" style={{ top: y(h + 30) }} />)}
              {r && r[0] > ini && <i className="ag-rej__fuera" style={{ top: 0, height: y(r[0]) }} />}
              {r && r[1] < finM && <i className="ag-rej__fuera" style={{ top: y(r[1]), height: y(finM) - y(r[1]) }} />}
              {col.pausa && <i className="ag-rej__fuera is-pausa" style={{ top: y(minutos(col.pausa[0])), height: y(minutos(col.pausa[1])) - y(minutos(col.pausa[0])) }} title="Pausa" />}
              {col.esHoy && ahora >= ini && ahora <= finM && <i className="ag-rej__ahora" style={{ top: y(ahora) }} />}
              {col.citas.filter((c) => c.hora).map((c) => {
                const l = lay.get(c.id) ?? { col: 0, cols: 1 };
                const top = y(minutos(c.hora!));
                const alto = Math.max(22, (Math.max(15, c.duracion) / 60) * PX - 2);
                return <Bloque key={c.id} c={c} abrir={(x, el) => { if (!arr.recienArrastro()) abrir(x, el); }} corto={alto < 46} arrastrable={editable(c)}
                  estado={arr.hueco === c.id ? ' ag-arr-hueco' : arr.provisional === c.id ? ' ag-arr-provisional' : ''}
                  agarrar={(e, modo) => arr.empezar(e, modo, c, col, minutos(c.hora!))} estilo={{ top, height: alto, left: `calc(${(l.col / l.cols) * 100}% + 2px)`, width: `calc(${100 / l.cols}% - 4px)` }} />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Bloque({ c, abrir, estilo, plano, corto, arrastrable, estado = '', agarrar }: {
  c: CitaAgenda; abrir: (c: CitaAgenda, el?: HTMLElement) => void; estilo?: React.CSSProperties; plano?: boolean; corto?: boolean; arrastrable?: boolean;
  estado?: string; agarrar?: (e: React.PointerEvent, modo: 'mover' | 'estirar') => void;
}) {
  return (
    <button type="button" onPointerDown={arrastrable ? (e) => agarrar?.(e, 'mover') : undefined}
      className={`ag-bloque${estado}${c.duracion_manual ? ' is-dur-manual' : ''}${arrastrable ? ' is-movible' : ''}${plano ? ' is-plano' : ''}${corto ? ' is-corto' : ''}${c.urgente ? ' is-urgente' : ''}`} style={{ ...estilo, ['--k' as string]: colorDe(c) }} onClick={(e) => abrir(c, e.currentTarget)}
      title={`${h12(c.hora)} · ${c.nombre} · ${estudiosTxt(c)} · ${nombreEstado(c)}`}>
      <span className="ag-bloque__h">{c.hora ? h12(c.hora) : 'Sin hora'}{c.turno && <em>{c.turno}</em>}</span>
      <b className="ag-bloque__n">{c.urgente && <Icono n="siren" />}{c.nombre}</b>
      <span className="ag-bloque__e">{estudiosTxt(c)}</span>
      {arrastrable && !plano && <span className="ag-arr-asa" aria-hidden="true" title="Arrastra para cambiar la duración" onPointerDown={(e) => agarrar?.(e, 'estirar')} onClick={(e) => e.stopPropagation()} />}
    </button>
  );
}

/** Minutos del día en Santo Domingo (UTC−4). */
function minutosRd() {
  const d = new Date(Date.now() - 4 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
