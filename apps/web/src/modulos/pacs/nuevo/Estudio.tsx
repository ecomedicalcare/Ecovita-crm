import { LADOS_PACS, LADO_PACS, MODALIDADES_PACS, MODALIDAD_PACS, TIPOS_RESPALDO_PACS, esLadoPacs, type OpcionesPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { nombreMed, sigla } from '../comun/piezas';
import { OTRO, type FormNuevo, type Poner } from './estado';

/** 2 · Estudio: modalidad en fichas, tipo desde el catálogo de Ítems (u «Otro (escribir)»), región, solicitante, radiólogo, equipo e indicación. */
export function PasoEstudio({ f, poner, op }: { f: FormNuevo; poner: Poner; op: OpcionesPacs }) {
  const tipos = op.tipos[f.modalidad]?.length ? op.tipos[f.modalidad]! : TIPOS_RESPALDO_PACS[f.modalidad];
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><span className="px-num">2</span> Estudio</h2>
      <span className="ck-label">Modalidad <span className="req">*</span></span>
      <div className="px-modchips" role="radiogroup" aria-label="Modalidad">
        {MODALIDADES_PACS.map((m) => { const x = MODALIDAD_PACS[m], on = f.modalidad === m; return (
          <button key={m} type="button" role="radio" aria-checked={on} className={`px-modchip${on ? ' is-on' : ''}`} style={{ ['--k' as string]: x.color }}
            onClick={() => poner({ modalidad: m, tipo: tipos.includes(f.tipo) || f.tipo === OTRO ? '' : f.tipo })}>
            <Icono n={x.ico} /><b>{sigla(m)}</b><small>{x.l}</small></button>); })}
      </div>
      <div className="ck-grid px-grid">
        <div className="ck-field ck-span-2">
          <label className="ck-label" htmlFor="pxTipo">Tipo de estudio <span className="req">*</span></label>
          <select id="pxTipo" className="ck-select" value={f.tipo} onChange={(e) => poner({ tipo: e.target.value })}>
            <option value="">— Selecciona el tipo —</option>{tipos.map((t) => <option key={t} value={t}>{t}</option>)}<option value={OTRO}>Otro (escribir)</option></select>
          {f.tipo === OTRO && <input className="ck-input px-mt" autoFocus maxLength={140} placeholder="Escribe el tipo de estudio…" value={f.manual} onChange={(e) => poner({ manual: e.target.value })} />}
        </div>
        <label className="ck-field"><span className="ck-label">Región anatómica</span>
          <input className="ck-input" maxLength={140} placeholder="Ej: Abdomen superior" value={f.region} onChange={(e) => poner({ region: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Lado</span>
          <select className="ck-select" value={f.lado ?? ''} onChange={(e) => poner({ lado: esLadoPacs(e.target.value) ? e.target.value : null })}>
            <option value="">No aplica</option>{LADOS_PACS.map((l) => <option key={l} value={l}>{LADO_PACS[l].l}</option>)}</select></label>
        <label className="ck-field"><span className="ck-label">Médico solicitante</span>
          <input className="ck-input" maxLength={150} placeholder="Médico que refiere (externo)" value={f.solicitante} onChange={(e) => poner({ solicitante: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Radiólogo / médico que interpreta</span>
          <select className="ck-select" value={f.interpreta || ''} onChange={(e) => poner({ interpreta: Number(e.target.value) || 0 })}>
            <option value="">— Sin asignar —</option>
            {op.medicos.map((m) => <option key={m.id} value={m.id}>{nombreMed(`${m.nombre} ${m.apellido}`, m.sexo)}{m.especialidad ? ` · ${m.especialidad}` : ''}</option>)}</select></label>
        <label className="ck-field ck-span-2"><span className="ck-label">Equipo utilizado</span>
          <input className="ck-input" maxLength={120} placeholder="Marca / modelo" value={f.equipo} onChange={(e) => poner({ equipo: e.target.value })} /></label>
        <label className="ck-field ck-span-2"><span className="ck-label">Indicación clínica</span>
          <textarea className="ck-textarea" rows={3} placeholder="Motivo de la solicitud, diagnóstico presuntivo…" value={f.indicacion} onChange={(e) => poner({ indicacion: e.target.value })} /></label>
      </div>
    </section>
  );
}
