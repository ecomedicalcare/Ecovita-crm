import { VIAS, type ExpedienteHc, type MedConsulta, type OpcionesHc } from '@ecovita/shared';
import { BotonIcono, Icono, Interruptor, confirmar, toast } from '@/kit';
import { meds, type MedCatalogo } from '../api';
import { alergiaDe, norm, sevI, sumarDias } from '../util';
import { Busca } from './Busca';
import type { FormConsulta, Poner } from './estado';
import '@/kit/estilos/modulos/historia.css';

/**
 * Paso 3: plan, medicamentos (Vademécum o texto libre; aviso y confirmación si el paciente es alérgico; repetir la
 * medicación activa), indicaciones, próximo control (atajos 1 sem … 6 meses y apartar la cita) y notas privadas.
 */
const PROX: [number, string][] = [[7, '1 semana'], [14, '2 semanas'], [30, '1 mes'], [90, '3 meses'], [180, '6 meses']];

export function Paso3({ f, poner, d, op }: { f: FormConsulta; poner: Poner; d: ExpedienteHc; op: OpcionesHc }) {
  const alerta = op.opc.alerta_alergias;
  const act = d.tratamientos.filter((t) => t.activo);
  const agregar = async (m: MedConsulta) => {
    if (f.meds.some((x) => norm(x.medicamento) === norm(m.medicamento))) return toast('info', `«${m.medicamento}» ya está en la lista.`);
    const al = alergiaDe(`${m.medicamento} ${m.principio_activo ?? ''}`, d.alergias, alerta);
    if (al) {
      const r = await confirmar({ title: 'Alerta de alergia', icon: 'warning', confirmButtonText: 'Sí, lo indico', cancelButtonText: 'No', confirmButtonColor: '#dc2626',
        html: `El paciente es alérgico a <b>${esc(al.agente)}</b> (${esc(sevI(al.severidad).l.toLowerCase())}${al.reaccion ? `: ${esc(al.reaccion)}` : ''}).<br>¿Indicar <b>${esc(m.medicamento)}</b> de todos modos?` });
      if (!r.isConfirmed) return;
    }
    poner('meds', (a) => [...a, { dosis: '', via: 'oral', frecuencia: '', duracion: '', indicaciones: '', ...m }]);
  };
  const cambiar = (i: number, k: keyof MedConsulta, v: string) => poner('meds', (a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <>
      <div className="ck-field"><label className="ck-label" htmlFor="hcFPlan">Plan de tratamiento</label>
        <textarea className="ck-textarea hc-ta" id="hcFPlan" rows={3} maxLength={10000} placeholder="Conducta, estudios solicitados, referimientos, recomendaciones…" value={f.plan} onChange={(e) => poner('plan', e.target.value)} /></div>
      <fieldset className="ck-fieldset hc-meds">
        <legend><Icono n="pill" /> Medicamentos indicados</legend>
        <div className="ck-search hc-acwrap"><Icono n="search" />
          <Busca<MedCatalogo> etiqueta="Buscar medicamento" placeholder="Busca en el Vademécum o escribe el medicamento y pulsa Enter…" buscar={meds}
            vacio={(q) => <>No está en el Vademécum. Pulsa <b>Enter</b> para agregar «{q}».</>}
            pintar={(m) => (<>
              <span className="ck-rec__ico hc-ac-pill"><Icono n="pill" /></span>
              <div className="ck-ac__t"><b>{m.nombre_comercial}{m.concentracion ? ` ${m.concentracion}` : ''}</b><small>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ')}</small></div>
              {m.es_controlado && <span className="ck-tag ck-tag--danger">Controlado</span>}
              {alergiaDe(`${m.nombre_comercial} ${m.principio_activo ?? ''}`, d.alergias, alerta) && <span className="ck-tag ck-tag--danger"><Icono n="shield-alert" /> Alergia</span>}
            </>)}
            elegir={(m) => void agregar({ medicamento: [m.nombre_comercial, m.concentracion].filter(Boolean).join(' '), medicamento_id: m.id, principio_activo: m.principio_activo,
              dosis: m.dosis_usual ?? '', via: m.via_usual && VIAS[m.via_usual] ? m.via_usual : 'oral', frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '' })}
            alEnter={(t) => void agregar({ medicamento: t })} />
        </div>
        <div className="hc-meds__list">
          {f.meds.length ? f.meds.map((m, i) => {
            const al = alergiaDe(`${m.medicamento} ${m.principio_activo ?? ''}`, d.alergias, alerta);
            const c = (k: 'dosis' | 'frecuencia' | 'duracion' | 'indicaciones') => ({ value: m[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => cambiar(i, k, e.target.value) });
            return (
              <div key={i} className={`hc-medrow${al ? ' is-alg' : ''}`}>
                <div className="hc-medrow__n">
                  <span className="hc-medrow__ico"><Icono n="pill" /></span>
                  <div><b>{m.medicamento}</b>{m.principio_activo && <small>{m.principio_activo}</small>}{al && <small className="hc-medrow__alg"><Icono n="shield-alert" /> Alérgico a {al.agente}</small>}</div>
                  <BotonIcono icono="x" tono="danger" etiqueta="Quitar" onClick={() => poner('meds', (a) => a.filter((_, j) => j !== i))} />
                </div>
                <div className="hc-medrow__f">
                  <input className="ck-input" placeholder="Dosis" maxLength={60} aria-label="Dosis" {...c('dosis')} />
                  <select className="ck-select" aria-label="Vía" value={m.via ?? 'oral'} onChange={(e) => cambiar(i, 'via', e.target.value)}>
                    {Object.entries(VIAS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <input className="ck-input" placeholder="Frecuencia" maxLength={60} list="hcFrecList" aria-label="Frecuencia" {...c('frecuencia')} />
                  <input className="ck-input" placeholder="Duración" maxLength={60} list="hcDurList" aria-label="Duración" {...c('duracion')} />
                  <input className="ck-input hc-medrow__ind" placeholder="Indicaciones (opcional)" maxLength={1000} aria-label="Indicaciones" {...c('indicaciones')} />
                </div>
              </div>
            );
          }) : <p className="hc-box__vacio"><Icono n="pill" /> Sin medicamentos nuevos en esta consulta.</p>}
        </div>
        {act.length > 0 && (
          <div className="hc-meds__act">
            <span className="ck-hint"><Icono n="repeat" /> Medicación activa (se mantiene; repítela si vas a recetarla de nuevo):</span>
            {act.map((t) => (
              <button key={t.id} type="button" className="ck-chip" title="Agregar a esta consulta"
                onClick={() => void agregar({ medicamento: t.medicamento, medicamento_id: t.medicamento_id ?? null, principio_activo: t.principio_activo, dosis: t.dosis, via: t.via, frecuencia: t.frecuencia, duracion: t.duracion, indicaciones: t.indicaciones })}>
                <Icono n="plus" /> {t.medicamento}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      <div className="ck-field"><label className="ck-label" htmlFor="hcFInd">Indicaciones al paciente</label>
        <textarea className="ck-textarea hc-ta" id="hcFInd" rows={2} maxLength={10000} placeholder="Dieta, reposo, signos de alarma, cuándo volver…" value={f.ind} onChange={(e) => poner('ind', e.target.value)} /></div>
      <div className="ck-grid hc-ctrl">
        <div className="ck-field"><label className="ck-label" htmlFor="hcFProx"><Icono n="calendar-clock" /> Próximo control</label>
          <input type="date" className="ck-input" id="hcFProx" min={op.hoy} value={f.prox} onChange={(e) => poner('prox', e.target.value)} />
          <div className="ck-chips hc-prox">
            {PROX.map(([n, l]) => { const v = sumarDias(op.hoy, n); return <button key={n} type="button" className={`ck-chip${f.prox === v ? ' is-active' : ''}`} onClick={() => poner('prox', v)}>{l}</button>; })}
          </div>
          {op.perm.agendar && <span className="hc-agendar"><Interruptor etiqueta="Al cerrar, apartar la cita en la Agenda" checked={f.agendar} onChange={(e) => poner('agendar', e.target.checked)} /></span>}
        </div>
        {op.opc.notas_privadas && (
          <div className="ck-field hc-privadas"><label className="ck-label" htmlFor="hcFPriv"><Icono n="lock-keyhole" /> Notas privadas del médico</label>
            <textarea className="ck-textarea" id="hcFPriv" rows={4} maxLength={5000} placeholder="Solo las verán tú y el superadministrador. No salen en el PDF." value={f.priv} onChange={(e) => poner('priv', e.target.value)} /></div>
        )}
      </div>
    </>
  );
}
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
