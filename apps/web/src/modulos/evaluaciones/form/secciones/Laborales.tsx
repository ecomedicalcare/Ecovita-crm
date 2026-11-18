import { RIESGOS_LAB, type LaboralesEval, type PuestoEval } from '@ecovita/shared';
import { Boton, BotonIcono, Icono } from '@/kit';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Antecedentes laborales» (nueva, evaluacion-2a bis): puestos anteriores (puesto, empresa, años y exposiciones a
 * riesgo, que luego cruza el motor de hallazgos con la audiometría y la espirometría) y accidentes de trabajo.
 * «Primer empleo» marca que no hay puestos anteriores.
 */
export function Laborales({ f }: { f: Fe }) {
  const l = f.ex.laborales;
  const set = (x: Partial<LaboralesEval>) => f.ponerEx('laborales', { ...l, ...x });
  const setP = (i: number, x: Partial<PuestoEval>) => set({ puestos: l.puestos.map((p, j) => (j === i ? { ...p, ...x } : p)), primer_empleo: false });
  const riesgo = (i: number, r: string) => { const p = l.puestos[i]!; setP(i, { riesgos: p.riesgos.includes(r) ? p.riesgos.filter((x) => x !== r) : [...p.riesgos, r] }); };
  return (
    <Seccion id="laborales" f={f}>
      <div className="ev-sub"><h3 className="ev-sub__t"><Icono n="briefcase" /> Puestos anteriores</h3>
        {!l.puestos.length && <button type="button" className={`ev-chip${l.primer_empleo ? ' is-on' : ''}`} style={{ ['--k' as string]: '#64748b' }} aria-pressed={l.primer_empleo}
          disabled={f.ro} onClick={() => set({ primer_empleo: !l.primer_empleo })}><Icono n="sparkles" /> Primer empleo</button>}</div>
      {l.puestos.length > 0 && <div className="ev-puestos">{l.puestos.map((p, i) => (
        <div className="ev-puesto" key={i}>
          <div className="ev-puesto__row">
            <input className="ck-input" maxLength={160} placeholder="Puesto (ej. operador de montacargas)" aria-label="Puesto" value={p.puesto} readOnly={f.ro}
              autoFocus={!p.puesto && !p.empresa} onChange={(e) => setP(i, { puesto: e.target.value })} />
            <input className="ck-input" maxLength={160} placeholder="Empresa" aria-label="Empresa" value={p.empresa} readOnly={f.ro} onChange={(e) => setP(i, { empresa: e.target.value })} />
            <input className="ck-input" maxLength={10} inputMode="decimal" placeholder="Años" aria-label="Años en el puesto" value={p.anios} readOnly={f.ro} onChange={(e) => setP(i, { anios: e.target.value })} />
            {!f.ro && <BotonIcono icono="trash-2" etiqueta="Quitar puesto" onClick={() => set({ puestos: l.puestos.filter((_, j) => j !== i) })} />}
          </div>
          <div className="ev-riesgos" role="group" aria-label="Exposición a riesgos"><span className="ev-riesgos__t">Exposición a:</span>
            {RIESGOS_LAB.map(([k, t, ic]) => <button key={k} type="button" className={`ev-riesgo${p.riesgos.includes(k) ? ' is-on' : ''}`} aria-pressed={p.riesgos.includes(k)}
              disabled={f.ro} onClick={() => riesgo(i, k)}><Icono n={ic} /> {t}</button>)}
          </div>
        </div>))}</div>}
      {!f.ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => set({ puestos: [...l.puestos, { puesto: '', empresa: '', anios: '', riesgos: [] }], primer_empleo: false })}>Agregar puesto anterior</Boton>}

      <div className={`ev-ant ev-mt${l.accidentes === 'si' ? ' is-si' : l.accidentes === 'no' ? ' is-no' : ''}`}>
        <div className="ev-ant__row"><span className="ev-ant__lbl">¿Ha sufrido accidentes en trabajos anteriores?</span>
          <div className="ev-tri" role="group" aria-label="Accidentes de trabajo">
            <button type="button" className="ev-tri__opt ev-tri__opt--si" aria-pressed={l.accidentes === 'si'} disabled={f.ro} onClick={() => set({ accidentes: l.accidentes === 'si' ? '' : 'si' })}><Icono n="check" /> Sí</button>
            <button type="button" className="ev-tri__opt ev-tri__opt--no" aria-pressed={l.accidentes === 'no'} disabled={f.ro} onClick={() => set({ accidentes: l.accidentes === 'no' ? '' : 'no', accidentes_desc: '' })}><Icono n="x" /> No</button>
          </div></div>
        {l.accidentes === 'si' && <textarea className="ck-textarea ev-ant__desc" rows={2} maxLength={500} placeholder="Tipo de accidente, año, lesión, días de incapacidad, secuelas…" aria-label="Detalle de los accidentes"
          value={l.accidentes_desc} readOnly={f.ro} autoFocus={!l.accidentes_desc} onChange={(e) => set({ accidentes_desc: e.target.value })} />}
      </div>
    </Seccion>
  );
}
