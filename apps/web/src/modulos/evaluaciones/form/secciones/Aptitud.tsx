import { APTITUD_EVAL, RESTRICCIONES_EVAL, aptitudSugerida, autoVigentes, type AptitudDet } from '@ecovita/shared';
import { Alternar, Boton, Icono } from '@/kit';
import { Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Aptitud laboral (evaluacion-2c parte 2, paso 14 del flujo de Carlos): la sugerencia por la severidad de los hallazgos y
 * la decisión del médico en 2 pasos. Paso 1: Apto / Apto con restricciones / Pendiente / No apto. Paso 2 (si no es Apto):
 * temporal o permanente (con fecha de revisión), restricciones de catálogo y recomendaciones de la post-evaluación.
 */
const ETQ = Object.fromEntries(APTITUD_EVAL.map(([k, l]) => [k, l]));
const CORTO: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Apto con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };

export function Aptitud({ f }: { f: Fe }) {
  const apt = f.txt('aptitud'), det = f.ex.aptitud_det;
  const sug = aptitudSugerida(autoVigentes(f.auto, f.ex.decisiones), f.ex.hallazgos.filter((h) => h.origen !== 'auto'));
  const paso2 = ['apto_restricciones', 'pendiente', 'no_apto'].includes(apt);
  const ponerDet = (c: Partial<AptitudDet>) => f.ponerEx('aptitud_det', { ...det, ...c });
  const alternar = (k: keyof Pick<AptitudDet, 'restricciones' | 'recomendaciones'>, x: string) =>
    ponerDet({ [k]: det[k].includes(x) ? det[k].filter((y) => y !== x) : [...det[k], x] });
  const usar = () => {
    f.poner({ aptitud: sug.valor });
    if (sug.valor !== 'apto') ponerDet({ tipo: det.tipo || 'temporal', restricciones: [...new Set([...det.restricciones, ...sug.restricciones])] });
  };
  const recs = [...new Set([...f.ex.post.recomendaciones, ...det.recomendaciones])];
  return (
    <div className="ev-apt">
      <div className="ev-apt__h"><Icono n="scale" /><div><b>Evaluación de aptitud laboral</b><small>La sugerencia sale de la severidad de los hallazgos; la decisión final es del médico.</small></div></div>
      {!f.ro && <div className={`ev-apt__sug is-${sug.valor}`}>
        <span className="ev-apt__sug-t"><Icono n="sparkles" /> Sugerido: <b>{CORTO[sug.valor]}</b></span>
        <small>{sug.motivo}{sug.restricciones.length > 0 && sug.valor !== 'apto' ? ` Restricciones sugeridas: ${sug.restricciones.length}.` : ''}</small>
        {apt !== sug.valor && <Boton variante="soft" tamano="sm" icono="check" onClick={usar}>Usar sugerencia</Boton>}
      </div>}
      <span className="ck-label ev-mt"><b className="ev-apt__paso">1</b> Decisión del médico</span>
      <div className="ev-apt__ops" role="radiogroup" aria-label="Aptitud laboral">
        {[...APTITUD_EVAL, ['', 'Sin conclusión de aptitud', 'mute'] as const].map(([k, l, tono]) => (
          <button key={k || 'nada'} type="button" role="radio" aria-checked={apt === k} className={`ev-apt__op ev-apt__op--${tono}${apt === k ? ' is-on' : ''}`}
            disabled={f.ro} onClick={() => f.poner({ aptitud: k })}>{l}</button>))}
      </div>
      {paso2 && <div className="ev-apt__p2">
        <span className="ck-label"><b className="ev-apt__paso">2</b> {apt === 'pendiente' ? 'Qué falta y mientras tanto' : 'Tipo de restricción'} · {ETQ[apt]}</span>
        <div className="ev-apt__tipo">
          <Alternar etiqueta="Tipo de restricción" valor={det.tipo} onCambiar={(x) => !f.ro && ponerDet({ tipo: x as AptitudDet['tipo'], revision: x === 'temporal' ? det.revision : '' })}
            opciones={[{ valor: 'temporal', etiqueta: 'Temporal', icono: 'timer' }, { valor: 'permanente', etiqueta: 'Permanente', icono: 'infinity' }]} />
          {det.tipo === 'temporal' && <label className="ck-field ev-apt__rev"><span className="ck-label">Revisar el</span>
            <input type="date" className="ck-input" value={det.revision} disabled={f.ro} onChange={(e) => ponerDet({ revision: e.target.value })} /></label>}
        </div>
        <span className="ck-label">Restricciones</span>
        <div className="ev-apt__chk">
          {RESTRICCIONES_EVAL.map(([k, l]) => (
            <label key={k} className={`ev-mop${det.restricciones.includes(k) ? ' is-on' : ''}`}>
              <input type="checkbox" checked={det.restricciones.includes(k)} disabled={f.ro} onChange={() => alternar('restricciones', k)} />
              <span>{l}{sug.restricciones.includes(k) && <em className="ev-apt__sugk">sugerida</em>}</span></label>))}
        </div>
        {recs.length > 0 && <><span className="ck-label">Recomendaciones (de la post-evaluación)</span>
          <div className="ev-apt__chk">{recs.map((r) => (
            <label key={r} className={`ev-mop${det.recomendaciones.includes(r) ? ' is-on' : ''}`}>
              <input type="checkbox" checked={det.recomendaciones.includes(r)} disabled={f.ro} onChange={() => alternar('recomendaciones', r)} /><span>{r}</span></label>))}</div></>}
      </div>}
      {(paso2 || f.txt('aptitud_restricciones')) && <Texto f={f} c="aptitud_restricciones" label="Otras restricciones, recomendaciones o estudios pendientes" max={1000} area />}
    </div>
  );
}
