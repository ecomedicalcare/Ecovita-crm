import { SISTEMAS, TIPOS_CONSULTA, type ConsultaHistoria, type ExpedienteHc, type OpcionesHc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { cie10, type CitaPaciente, type Cie10 } from '../api';
import { fechaLarga, hora, nombreDe } from '../util';
import { Busca } from './Busca';
import type { FormConsulta, Poner } from './estado';
import { Signos } from './Signos';
import '@/kit/estilos/modulos/historia.css';

/** Pasos 1 (motivo y signos) y 2 (examen y diagnóstico) del modal de consulta. */
interface Base { f: FormConsulta; poner: Poner; err: { motivo: boolean; dx: boolean } }

export function Paso1({ f, poner, err, op, citas, bloqueado, prev }: Base & { op: OpcionesHc; citas: CitaPaciente[]; bloqueado: boolean; prev: ConsultaHistoria | null }) {
  const t = (k: 'motivo' | 'ea' | 'te' | 'rs') => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => poner(k, e.target.value) });
  return (
    <>
      <div className="ck-grid ck-grid--3 hc-cons__meta">
        <div className="ck-field"><label className="ck-label" htmlFor="hcFFecha">Fecha y hora</label>
          <input type="datetime-local" className="ck-input" id="hcFFecha" value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} /></div>
        <div className={`ck-field${bloqueado ? ' is-locked' : ''}`}><label className="ck-label" htmlFor="hcFMedico">Médico que firma</label>
          <select className="ck-select" id="hcFMedico" disabled={bloqueado} value={f.medico_id} onChange={(e) => poner('medico_id', e.target.value)}>
            <option value="">Elegir médico…</option>
            {op.medicos.map((m) => <option key={m.id} value={m.id}>{nombreDe(m)}{m.especialidad ? ` · ${m.especialidad}` : ''}</option>)}
          </select></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcFCita"><Icono n="calendar-check" /> Cita de la agenda</label>
          <select className="ck-select" id="hcFCita" value={f.cita_id} onChange={(e) => poner('cita_id', e.target.value)}>
            <option value="">Sin cita vinculada</option>
            {citas.map((c) => <option key={c.id} value={c.id}>{fechaLarga(c.fecha)} · {hora(c.fecha)} · {c.estudio || 'Cita'}</option>)}
          </select></div>
      </div>
      <div className="ck-field"><span className="ck-label">Tipo de consulta</span>
        <div className="ck-chips hc-tipos" role="radiogroup">
          {Object.entries(TIPOS_CONSULTA).map(([k, [l, ic, c]]) => (
            <button key={k} type="button" role="radio" aria-checked={f.tipo === k} className={`ck-chip${f.tipo === k ? ' is-active' : ''}`} style={{ ['--k' as string]: c }} onClick={() => poner('tipo', k)}><Icono n={ic} /> {l}</button>
          ))}
        </div>
      </div>
      <div className={`ck-field hc-req${err.motivo ? ' is-err' : ''}`}><label className="ck-label" htmlFor="hcFMotivo">Motivo de consulta <span className="req">*</span></label>
        <textarea className="ck-textarea hc-ta" id="hcFMotivo" rows={2} maxLength={5000} placeholder="En palabras del paciente: ¿qué lo trae hoy?" autoFocus {...t('motivo')} />
        {err.motivo && <span className="hc-err">Escribe el motivo de consulta para poder cerrarla.</span>}</div>
      <div className="ck-grid hc-grid-ea">
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcFEa">Enfermedad actual / anamnesis</label>
          <textarea className="ck-textarea hc-ta" id="hcFEa" rows={4} maxLength={10000} placeholder="Inicio, evolución, características, síntomas asociados, tratamientos previos…" {...t('ea')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcFTe">Tiempo de evolución</label><input className="ck-input" id="hcFTe" maxLength={60} placeholder="3 días, 2 semanas…" list="hcTeList" {...t('te')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcFRs">Revisión por sistemas</label><input className="ck-input" id="hcFRs" maxLength={5000} placeholder="Niega fiebre, disnea, pérdida de peso…" {...t('rs')} /></div>
      </div>
      <Signos f={f} poner={poner} prev={prev} />
    </>
  );
}

const pintarDx = (x: Cie10) => (<>
  <span className="ck-code hc-ac-code">{x.codigo || '—'}</span>
  <div className="ck-ac__t"><b>{x.nombre}</b>{x.veces ? <small><Icono n="history" /> usado {x.veces} {x.veces === 1 ? 'vez' : 'veces'} en el centro</small> : <small>CIE-10</small>}</div>
</>);
const vacioDx = () => 'Sin coincidencias. Puedes escribir el diagnóstico a mano en «Descripción».';

export function Paso2({ f, poner, err, d }: Base & { d: ExpedienteHc }) {
  const n = Object.values(f.sis).filter((v) => v.trim()).length;
  const total = Object.keys(SISTEMAS).length;
  const todoNormal = () => poner('sis', (a) => Object.fromEntries(Object.entries(SISTEMAS).map(([k, [, , nl]]) => [k, a[k]?.trim() ? a[k]! : nl])));
  const agregarOtro = (x: { cie10: string | null; nombre: string }) => poner('otros', (a) => [...a, x]);
  return (
    <>
      <div className="ck-field"><label className="ck-label" htmlFor="hcFEx">Examen físico</label>
        <textarea className="ck-textarea hc-ta" id="hcFEx" rows={3} maxLength={10000} placeholder="Hallazgos generales de la exploración…" value={f.ex} onChange={(e) => poner('ex', e.target.value)} /></div>
      <details className="hc-sis" open={n > 0 || undefined}>
        <summary><Icono n="list-tree" /> Examen por sistemas <small>{n ? `· ${n} de ${total} con datos` : ''}</small>
          <button type="button" className="hc-mini" onClick={(e) => { e.preventDefault(); (e.currentTarget.closest('details') as HTMLDetailsElement).open = true; todoNormal(); }}>Todo normal</button></summary>
        <div className="hc-sis__grid">
          {Object.entries(SISTEMAS).map(([k, [l, ic, nl]]) => (
            <div key={k} className="hc-sis__f">
              <label htmlFor={`hcSis-${k}`}><Icono n={ic} /> {l}
                <button type="button" className="hc-mini" title={nl} onClick={() => { if (!f.sis[k]?.trim()) poner('sis', (a) => ({ ...a, [k]: nl })); }}>Normal</button></label>
              <textarea className="ck-textarea" id={`hcSis-${k}`} rows={2} maxLength={2000} value={f.sis[k] ?? ''} onChange={(e) => poner('sis', (a) => ({ ...a, [k]: e.target.value }))} />
            </div>
          ))}
        </div>
      </details>
      <fieldset className={`ck-fieldset hc-dx hc-req${err.dx ? ' is-err' : ''}`}>
        <legend><Icono n="target" /> Diagnóstico principal <span className="req">*</span></legend>
        <div className="hc-dx__row">
          <div className="ck-field hc-dx__q"><div className="ck-search hc-acwrap"><Icono n="search" />
            <Busca<Cie10> id="hcDxBuscar" etiqueta="Buscar diagnóstico" placeholder="Busca por nombre o código CIE-10 (ej.: hipertensión, I10)…" buscar={cie10} pintar={pintarDx} vacio={vacioDx}
              elegir={(x) => { poner('cie', x.codigo || ''); poner('dx', x.nombre); }} /></div></div>
          <div className="hc-dx__tipo ck-chips" role="radiogroup">
            {([['presuntivo', 'Presuntivo', '#d97706'], ['definitivo', 'Definitivo', '#059669']] as const).map(([k, l, c]) => (
              <button key={k} type="button" role="radio" aria-checked={f.tipoDx === k} className={`ck-chip${f.tipoDx === k ? ' is-active' : ''}`} style={{ ['--k' as string]: c }} onClick={() => poner('tipoDx', k)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="ck-grid hc-dx__sel">
          <div className="ck-field"><label className="ck-label" htmlFor="hcFCie">Código CIE-10</label><input className="ck-input hc-mono" id="hcFCie" maxLength={10} placeholder="I10" value={f.cie} onChange={(e) => poner('cie', e.target.value)} /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="hcFDx">Descripción</label><input className="ck-input" id="hcFDx" maxLength={200} placeholder="Hipertensión esencial (primaria)" value={f.dx} onChange={(e) => poner('dx', e.target.value)} /></div>
        </div>
        {d.problemas.length > 0 && (
          <div className="hc-dx__prev"><span className="ck-hint">Diagnósticos previos:</span>
            {d.problemas.slice(0, 4).map((x) => (
              <button key={`${x.cie10}${x.nombre}`} type="button" className="ck-chip hc-dxq" onClick={() => { poner('cie', x.cie10 ?? ''); poner('dx', x.nombre); }}>
                {x.cie10 && <span className="ck-code">{x.cie10}</span>} {x.nombre.length > 46 ? `${x.nombre.slice(0, 46)}…` : x.nombre}
              </button>
            ))}
          </div>
        )}
        {err.dx && <span className="hc-err">El diagnóstico es obligatorio para cerrar la consulta.</span>}
        <div className="hc-dx__otros"><span className="ck-label">Otros diagnósticos</span>
          <div className="hc-dxchips">
            {f.otros.length ? f.otros.map((x, i) => (
              <span key={i} className="hc-dxchip">{x.cie10 && <span className="ck-code">{x.cie10}</span>} {x.nombre}
                <button type="button" aria-label="Quitar" onClick={() => poner('otros', (a) => a.filter((_, j) => j !== i))}><Icono n="x" /></button></span>
            )) : <span className="ck-muted hc-small">Ninguno</span>}
          </div>
          <div className="ck-search hc-acwrap hc-dx__add"><Icono n="plus" />
            <Busca<Cie10> etiqueta="Agregar diagnóstico secundario" placeholder="Agregar diagnóstico secundario… (Enter para escribirlo a mano)" buscar={cie10} pintar={pintarDx}
              elegir={(x) => agregarOtro({ cie10: x.codigo || '', nombre: x.nombre })} alEnter={(t) => agregarOtro({ cie10: '', nombre: t })} /></div>
        </div>
      </fieldset>
    </>
  );
}
