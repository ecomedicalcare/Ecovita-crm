import type { ConsultaHistoria, ExpedienteHc } from '@ecovita/shared';
import { Icono, fecha, hace, nf } from '@/kit';
import { fechaLarga, paTxt, sevI } from '../util';
import '@/kit/estilos/modulos/historia.css';

/** Panel derecho del modal de consulta: la consulta anterior y lo que hay que tener presente (alergias, medicación, antecedentes). */
export function Referencia({ d, p }: { d: ExpedienteHc; p: ConsultaHistoria | null }) {
  const act = d.tratamientos.filter((t) => t.activo);
  const s = p?.signos;
  return (
    <aside className="hc-cons__ref" aria-label="Consulta anterior">
      <div className="hc-ref__h"><Icono n="history" /> Consulta anterior</div>
      {p ? (
        <div className="hc-ref__card">
          <b>{fechaLarga(p.fecha_consulta)}</b><small>{hace(p.fecha_consulta)} · {p.medico_nombre}</small>
          <div className="hc-ref__dx">{p.diagnostico_cie10 && <><span className="ck-code">{p.diagnostico_cie10}</span> </>}{p.diagnostico_nombre || '—'}</div>
          <p><span>Motivo:</span> {p.motivo_consulta || '—'}</p>
          {s && (
            <div className="hc-ref__sv">
              {s.presion_sistolica != null && <span><small>PA</small>{paTxt(s)}</span>}
              {s.frecuencia_cardiaca != null && <span><small>FC</small>{nf(s.frecuencia_cardiaca, 0)}</span>}
              {s.peso != null && <span><small>Peso</small>{nf(s.peso, 1)}</span>}
              {s.imc != null && <span><small>IMC</small>{nf(s.imc, 1)}</span>}
              {s.glucosa != null && <span><small>Gluc.</small>{nf(s.glucosa, 0)}</span>}
            </div>
          )}
          {p.plan_tratamiento && <p><span>Plan:</span> {p.plan_tratamiento.length > 260 ? `${p.plan_tratamiento.slice(0, 260)}…` : p.plan_tratamiento}</p>}
          {p.proximo_control && <p><span>Control indicado:</span> {fecha(p.proximo_control)}</p>}
        </div>
      ) : <p className="hc-box__vacio">Es la primera consulta de este expediente.</p>}
      <div className="hc-ref__h"><Icono n="shield-alert" /> Alergias</div>
      {d.alergias.length ? d.alergias.map((a) => (
        <div key={a.id} className="hc-ref__alg" style={{ ['--k' as string]: sevI(a.severidad).c }}><b>{a.agente}</b><small>{sevI(a.severidad).l} · {a.reaccion ?? ''}</small></div>
      )) : <p className="hc-box__vacio">{d.hc.no_aplica.includes('alergias') ? 'Niega alergias.' : 'No registradas: pregúntale al paciente.'}</p>}
      <div className="hc-ref__h"><Icono n="pill" /> Medicación activa</div>
      {act.length ? <ul className="hc-medmini">{act.map((t) => <li key={t.id}><b>{t.medicamento}</b><small>{[t.dosis, t.frecuencia].filter(Boolean).join(' · ')}</small></li>)}</ul>
        : <p className="hc-box__vacio">Ninguna.</p>}
      {d.cronicas.length > 0 && <>
        <div className="hc-ref__h"><Icono n="activity" /> Antecedentes</div>
        <div className="hc-ref__tags">{d.cronicas.map((c) => <span key={c} className="ck-tag ck-tag--viol">{c}</span>)}</div>
      </>}
    </aside>
  );
}
