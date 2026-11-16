import { useEffect, useState } from 'react';
import type { LlamadoTv, OpcionesTv, TurnoTv } from '@ecovita/shared';

/** Piezas de la pantalla de turnos: reloj, fila de un paciente y el aviso grande del llamado. */
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function Reloj() {
  const [d, setD] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setD(new Date()), 10_000); return () => clearInterval(t); }, []);
  const h = d.getHours();
  return (
    <div className="tv-reloj" aria-live="off">
      <b>{(h % 12) || 12}<i>:</i>{String(d.getMinutes()).padStart(2, '0')}<small>{h < 12 ? 'a. m.' : 'p. m.'}</small></b>
      <span>{DIAS[d.getDay()]}, {d.getDate()} de {MESES[d.getMonth()]}</span>
    </div>
  );
}

export function Fila({ it, o, atencion, reciente, nuevo, i }: { it: TurnoTv; o: OpcionesTv; atencion: boolean; reciente: boolean; nuevo: boolean; i: number }) {
  const sub = [it.estudio, it.medico].filter(Boolean).join(' · ');
  return (
    <li className={`tv-fila${reciente ? ' is-reciente' : ''}${nuevo ? ' is-nuevo' : ''}`} style={{ '--i': i } as React.CSSProperties}>
      {o.turno && <span className="tv-fila__turno">{it.turno}</span>}
      <span className="tv-fila__dato">
        <b>{it.nombre}</b>
        {sub && <span>{sub}</span>}
      </span>
      {!atencion && <span className="tv-fila__min"><b>{it.min}</b> min</span>}
      {atencion && reciente && <span className="tv-fila__pulso" aria-hidden="true" />}
    </li>
  );
}

export function Aviso({ it, o }: { it: LlamadoTv | null; o: OpcionesTv | undefined }) {
  const [ult, setUlt] = useState<LlamadoTv | null>(it);
  useEffect(() => { if (it) setUlt(it); }, [it]);
  const x = it ?? ult;
  return (
    <div className={`tv-aviso${it ? ' is-ver' : ''}`} role="alert" aria-live="assertive">
      <span className="tv-aviso__ondas" aria-hidden="true"><i /><i /><i /></span>
      {x && (
        <div className="tv-aviso__caja" key={x.s}>
          <span className="tv-aviso__et">{x.prueba ? 'Prueba' : 'Turno'}</span>
          {(x.prueba || o?.turno) && <span className={`tv-aviso__tn${x.prueba ? " is-prueba" : ""}`}>{x.prueba ? '🔔' : x.turno}</span>}
          <span className="tv-aviso__nm">{x.prueba ? 'Prueba de sonido' : x.nombre}</span>
          {!x.prueba && <span className="tv-aviso__ds">{x.medico ? `Pase con ${x.medico}` : 'Favor pasar'}</span>}
          <span className="tv-aviso__es">{x.prueba ? 'Si escucha la voz, todo funciona' : x.estudio}</span>
        </div>
      )}
    </div>
  );
}

export function Activar({ alActivar, alOmitir }: { alActivar: () => void; alOmitir: () => void }) {
  return (
    <div className="tv-activar" onClick={alActivar}>
      <div className="tv-activar__caja">
        <span className="tv-activar__ico" aria-hidden="true">🔔</span>
        <b>Toque la pantalla para activar el sonido</b>
        <span>En el TV: presione <b>OK</b> en el control remoto. El navegador lo pide una vez cada vez que se abre la pantalla.</span>
        <button type="button" className="tv-activar__si" autoFocus onClick={(e) => { e.stopPropagation(); alActivar(); }}>Activar sonido y voz</button>
        <button type="button" className="tv-activar__no" onClick={(e) => { e.stopPropagation(); alOmitir(); }}>Seguir sin sonido</button>
      </div>
    </div>
  );
}
