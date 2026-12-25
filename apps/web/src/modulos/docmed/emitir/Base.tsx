import type { OpcionesDocs } from '@ecovita/shared';
import { Autocompletar, BotonIcono, Icono } from '@/kit';
import { buscarPacientes } from '../api';
import type { Signos } from './estado';

/** Paciente, médico que firma, fecha, diagnóstico y signos vitales opcionales (la base de todo documento). */
export interface Pac { id: number; nombre: string; cedula: string; edad: number | null }
interface Props {
  op: OpcionesDocs; pac: Pac | null; setPac: (p: Pac | null) => void; med: number | null; setMed: (m: number | null) => void;
  fecha: string; setFecha: (f: string) => void; dx: string; setDx: (d: string) => void; sv: Signos; setSv: (s: Signos) => void; verSv: boolean; setVerSv: (v: boolean) => void;
  /** Desde una consulta: el paciente y el médico que firma son los de ella. */
  fijos?: boolean;
}
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');
const SV: [keyof Signos, string, string][] = [['talla', 'Talla', 'cm'], ['ta', 'T.A.', '120/80'], ['fc', 'F.C.', 'lpm'], ['fr', 'F.R.', 'rpm'], ['temp', 'Temp.', '°C'], ['spo2', 'SpO₂', '%']];

export function Base({ op, pac, setPac, med, setMed, fecha, setFecha, dx, setDx, sv, setSv, verSv, setVerSv, fijos }: Props) {
  return (
    <fieldset className="dm-base">
      <div className="dm-grid">
        <label className="ck-label"><span>Paciente <span className="req">*</span></span>
          {pac ? (
            <span className="dm-sel"><span className="dm-av">{ini(pac.nombre)}</span><span><b>{pac.nombre}</b><small>{[pac.cedula, pac.edad != null ? `${pac.edad} años` : ''].filter(Boolean).join(' · ')}</small></span>
              {!fijos && <BotonIcono icono="x" etiqueta="Cambiar paciente" onClick={() => setPac(null)} />}</span>
          ) : (
            <span className="dm-busca"><Icono n="search" /><Autocompletar autoFocus placeholder="Nombre, apellido o cédula…" buscar={buscarPacientes}
              pintar={(p) => <span className="dm-ac"><span className="dm-av">{ini(`${p.nombre} ${p.apellido}`)}</span><span><b>{p.nombre} {p.apellido}</b><small>{[p.cedula, p.edad != null ? `${p.edad} años` : '', p.n_docs ? `${p.n_docs} doc.` : ''].filter(Boolean).join(' · ')}</small></span></span>}
              vacio={(q) => `Sin pacientes para «${q}»`} elegir={(p) => setPac({ id: p.id, nombre: `${p.nombre} ${p.apellido}`.trim(), cedula: p.cedula, edad: p.edad })} /></span>
          )}
        </label>
        <label className="ck-label"><span>Médico que firma <span className="req">*</span></span>
          <select className="ck-select" disabled={fijos} value={med ?? ''} onChange={(e) => setMed(Number(e.target.value) || null)}>
            <option value="">Elige el médico…</option>
            {op.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}{m.especialidad ? ` · ${m.especialidad}` : ''}</option>)}
          </select></label>
        <label className="ck-label"><span>Fecha de emisión <span className="req">*</span></span><input type="date" className="ck-input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <label className="ck-label"><span>Diagnóstico <span className="ck-muted">(sale en el PDF{op.opc.pideDx ? ' · se pide' : ''})</span></span>
          <input className="ck-input" maxLength={255} value={dx} onChange={(e) => setDx(e.target.value)} placeholder="Ej.: Faringoamigdalitis aguda" /></label>
      </div>
      <button type="button" className={`dm-sv-btn${verSv ? ' is-on' : ''}`} aria-expanded={verSv} onClick={() => setVerSv(!verSv)}>
        <Icono n="heart-pulse" /> Signos vitales <span className="ck-muted">(opcional · salen en el PDF)</span><Icono n="chevron-down" /></button>
      {verSv && (
        <div className="dm-sv">
          <label className="ck-label">Peso<span className="dm-unidad"><input className="ck-input" inputMode="decimal" maxLength={12} value={sv.peso} onChange={(e) => setSv({ ...sv, peso: e.target.value })} />
            <select className="ck-select" value={sv.peso_u} onChange={(e) => setSv({ ...sv, peso_u: e.target.value as 'lb' | 'kg' })}><option>lb</option><option>kg</option></select></span></label>
          {SV.map(([k, l, ph]) => <label key={k} className="ck-label">{l}<input className="ck-input" maxLength={12} placeholder={ph} value={sv[k]} onChange={(e) => setSv({ ...sv, [k]: e.target.value })} /></label>)}
        </div>
      )}
    </fieldset>
  );
}
