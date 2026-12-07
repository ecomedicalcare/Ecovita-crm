import { useEffect, useState } from 'react';
import { Icono } from '@/kit';
import { ACTIVAR, AVISO, FILA, TV } from './clases';
import type { LlamadoTv, OpcionesTv, TurnoTv } from '@ecovita/shared';

/** Piezas de la pantalla de turnos: reloj, fila de un paciente y el aviso grande del llamado. */
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function Reloj() {
  const [d, setD] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setD(new Date()), 10_000); return () => clearInterval(t); }, []);
  const h = d.getHours();
  return (
    <div className={TV.reloj} aria-live="off">
      <b className={TV.hora}>{(h % 12) || 12}<i className={TV.dosPuntos}>:</i>{String(d.getMinutes()).padStart(2, '0')}<small className={TV.ampm}>{h < 12 ? 'a. m.' : 'p. m.'}</small></b>
      <span className={TV.fecha}>{DIAS[d.getDay()]}, {d.getDate()} de {MESES[d.getMonth()]}</span>
    </div>
  );
}

export function Fila({ it, o, atencion, reciente, nuevo, i }: { it: TurnoTv; o: OpcionesTv; atencion: boolean; reciente: boolean; nuevo: boolean; i: number }) {
  const sub = [it.estudio, it.medico].filter(Boolean).join(' · ');
  return (
    <li className={FILA.li({ atencion, reciente, nuevo })} style={{ '--i': i } as React.CSSProperties}>
      {o.turno && <span className={FILA.turno}>{it.turno}</span>}
      <span className={FILA.dato}>
        <b className={FILA.nombre(reciente)}>{it.nombre}</b>
        {sub && <span className={FILA.detalle}>{sub}</span>}
      </span>
      {!atencion && <span className={FILA.min}><b>{it.min}</b> min</span>}
      {atencion && reciente && <span className={FILA.pulso} aria-hidden="true" />}
    </li>
  );
}

export function Aviso({ it, o }: { it: LlamadoTv | null; o: OpcionesTv | undefined }) {
  const [ult, setUlt] = useState<LlamadoTv | null>(it);
  useEffect(() => { if (it) setUlt(it); }, [it]);
  const x = it ?? ult;
  return (
    <div className={AVISO.raiz(!!it)} role="alert" aria-live="assertive">
      <span className={AVISO.ondas} aria-hidden="true"><i className={AVISO.onda} /><i className={AVISO.onda} /><i className={AVISO.onda} /></span>
      {x && (
        <div className={AVISO.caja} key={x.s}>
          <span className={AVISO.etiqueta}>{x.prueba ? 'Prueba' : 'Turno'}</span>
          {(x.prueba || o?.turno) && <span className={AVISO.turno(!!x.prueba)}>{x.prueba ? <Icono n="bell" /> : x.turno}</span>}
          <span className={AVISO.nombre}>{x.prueba ? 'Prueba de sonido' : x.nombre}</span>
          {!x.prueba && <span className={AVISO.destino}>{x.medico ? `Pase con ${x.medico}` : 'Favor pasar'}</span>}
          <span className={AVISO.estudio}>{x.prueba ? 'Si escucha la voz, todo funciona' : x.estudio}</span>
        </div>
      )}
    </div>
  );
}

export function Activar({ alActivar, alOmitir }: { alActivar: () => void; alOmitir: () => void }) {
  return (
    <div className={ACTIVAR.raiz} onClick={alActivar}>
      <div className={ACTIVAR.caja}>
        <span className={ACTIVAR.campana} aria-hidden="true"><Icono n="bell" /></span>
        <b className={ACTIVAR.pregunta}>Toque la pantalla para activar el sonido</b>
        <span className={ACTIVAR.ayuda}>En el TV: presione <b>OK</b> en el control remoto. El navegador lo pide una vez cada vez que se abre la pantalla.</span>
        <button type="button" className={ACTIVAR.si} autoFocus onClick={(e) => { e.stopPropagation(); alActivar(); }}>Activar sonido y voz</button>
        <button type="button" className={ACTIVAR.no} onClick={(e) => { e.stopPropagation(); alOmitir(); }}>Seguir sin sonido</button>
      </div>
    </div>
  );
}
