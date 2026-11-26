import { Link } from 'react-router-dom';
import type { ResumenMedicos } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';
import { enCrm } from './api';
import '@/kit/estilos/modulos/medicos.css';

/** «Pulso del cuerpo médico» (md-pulse): activos, consultas por médico en 30 días y pendientes de firma. */
export function PulsoMedicos({ d, verSinFirma }: { d: ResumenMedicos | undefined; verSinFirma: () => void }) {
  const k = d?.kpi;
  const max = Math.max(1, ...(d?.actividad ?? []).map((a) => a.n));
  return (
    <div className="ck-card md-pulse" aria-busy={!d}>
      <div className="md-pulse__cell">
        <span className="ck-lbl">Médicos activos</span>
        <span className="md-big"><Contador valor={k?.activos ?? 0} /><small> de {nf(k?.total ?? 0)}</small></span>
        <div className="md-facts">
          <span className="md-fact"><Icono n="stethoscope" /> <b>{nf(k?.consultasHoy ?? 0)}</b> consultas hoy</span>
          <span className="md-fact"><Icono n="calendar-heart" /> <b>{nf(k?.citasHoy ?? 0)}</b> citas hoy</span>
          <span className="md-fact"><Icono n="layers" /> <b>{nf(k?.especialidades ?? 0)}</b> especialidades</span>
          {!!k?.sinUsuario && <span className="md-fact is-warn"><Icono n="user-round-x" /> <b>{nf(k.sinUsuario)}</b> sin usuario</span>}
        </div>
      </div>
      <div className="md-pulse__cell">
        <span className="ck-lbl">Consultas por médico · 30 días</span>
        <ul className="md-actv">
          {(d?.actividad ?? []).map((a) => (
            <li key={a.id}><Link to={`/medicos/${a.id}`}><span>{a.nombre}</span><b>{nf(a.n)}</b>{a.hoy > 0 && <em>{a.hoy} hoy</em>}</Link>
              <i style={{ width: `${Math.round((a.n / max) * 100)}%` }} /></li>
          ))}
          {d && !d.actividad.length && <li className="ck-muted">Sin consultas en 30 días.</li>}
        </ul>
      </div>
      <div className="md-pulse__cell">
        <span className="ck-lbl">Pendientes de firma</span>
        <div className="md-pend">
          <button type="button" className={`md-pend__i${k?.sinDocumentos ? ' is-warn' : ''}`} onClick={verSinFirma}>
            <span><Icono n="signature" /></span><div><b>{nf(k?.sinDocumentos ?? 0)}</b><small>médicos sin firma o sello</small></div></button>
          <a className={`md-pend__i${k?.evaluaciones ? ' is-warn' : ''}`} href={enCrm.evaluaciones('?estado=borrador')} target="_blank" rel="noopener">
            <span><Icono n="file-text" /></span><div><b>{nf(k?.evaluaciones ?? 0)}</b><small>evaluaciones sin firmar</small></div></a>
          <a className={`md-pend__i${k?.notas ? ' is-warn' : ''}`} href={enCrm.evaluaciones()} target="_blank" rel="noopener">
            <span><Icono n="notebook-pen" /></span><div><b>{nf(k?.notas ?? 0)}</b><small>notas de evolución sin firmar</small></div></a>
          {!!d?.empresas.length && (
            <div className="md-pend__emp"><Icono n="building-2" />
              {d.empresas.map((e) => <a key={e.id} href={enCrm.evaluaciones(`?empresa=${e.id}&estado=borrador`)} target="_blank" rel="noopener">{e.nombre} <b>{e.pend}</b></a>)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
