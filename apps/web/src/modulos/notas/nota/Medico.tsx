import type { MedicoNota } from '@ecovita/shared';
import { Icono, iniciales } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/** Médico que firma (riel del CRM): selector de los activos y su tarjeta con datos, firma y sello; avisa si faltan (F3). */
export function TarjetaMedico({ id }: { id: number }) {
  const k = api.claveMedico(id), { datos: m, error } = useConsulta(k, () => api.medico(k), { activa: id > 0, frescoMs: 60_000 });
  if (id && error) return <p className="ck-hint">{error}</p>;
  if (id && !m) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  if (!m) return <p className="ck-hint">Elige el médico que firma: sus datos, firma y sello salen en el PDF.</p>;
  const kv = [['Exequátur', m.exequatur], ['CMD', m.cmd], ['Cédula', m.cedula]].filter((x) => x[1]);
  return (
    <div className="nt-med">
      <div className="nt-med__top"><span className="ck-rec__ico ck-rec__ico--av">{iniciales(m.nombre)}</span>
        <div><b>{m.titulo} {m.nombre}</b><small>{[m.especialidad, m.subespecialidad].filter(Boolean).join(' · ')}</small></div></div>
      {kv.length > 0 && <dl className="nt-med__kv">{kv.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <div className="nt-med__sig">
        <figure><div className="nt-med__caja">{m.firma ? <img src={m.firma} alt={`Firma de ${m.nombre}`} /> : <span className="ck-muted">Sin firma</span>}</div><figcaption>Firma</figcaption></figure>
        <figure><div className="nt-med__caja">{m.sello ? <img src={m.sello} alt={`Sello de ${m.nombre}`} /> : <span className="ck-muted">—</span>}</div><figcaption>Sello</figcaption></figure>
      </div>
      {(!m.firma || !m.sello) && <p className="nt-med__aviso"><Icono n="triangle-alert" /> {!m.firma && !m.sello ? 'Este médico no tiene firma ni sello cargados.' : !m.firma ? 'Este médico no tiene firma cargada.' : 'Este médico no tiene sello cargado.'} Se cargan en Médicos.</p>}
    </div>
  );
}

export function Medico({ medicos, valor, set, soloLectura }: { medicos: MedicoNota[]; valor: number; set: (id: number) => void; soloLectura?: boolean }) {
  return (
    <section className="ck-card nt-rail__c" id="ntMedico">
      <h3><Icono n="stethoscope" /> Médico que firma la nota</h3>
      {!soloLectura && <label className="ck-field"><span className="ck-label">Seleccionar médico</span>
        <select className="ck-select" value={valor || ''} onChange={(e) => set(Number(e.target.value) || 0)}>
          <option value="">— Elige el médico —</option>
          {medicos.map((x) => <option key={x.id} value={x.id}>{x.titulo} {x.nombre}{x.especialidad ? ` — ${x.especialidad}` : ''}</option>)}</select></label>}
      <TarjetaMedico id={valor} />
    </section>
  );
}
