import { SNELLEN, VISION_COLORES, type VisionEval } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Agudeza visual» (nueva, evaluacion-2a bis): Snellen por ojo sin y con corrección, uso de lentes, visión de
 * colores (Ishihara) y observaciones. Interpreta en vivo (≥ 20/40 en el peor ojo = disminuida) y sugiere el hallazgo.
 */
const denom = (x: string) => { const m = /^20\/(\d+)$/.exec(x); return m ? Number(m[1]) : x ? 9999 : 0; };
type Ojo = 'od_sc' | 'oi_sc' | 'od_cc' | 'oi_cc';

function interpretar(v: VisionEval): [string, 'ok' | 'warn' | 'danger'] | null {
  const sc = Math.max(denom(v.od_sc), denom(v.oi_sc)), cc = Math.max(denom(v.od_cc), denom(v.oi_cc));
  if (!v.od_sc || !v.oi_sc) return null;
  const peor = v.lentes === 'si' && cc ? cc : sc;
  const con = v.lentes === 'si' && cc ? ' con corrección' : '';
  return peor <= 30 ? [`Agudeza visual normal${con}`, 'ok'] : peor <= 70 ? [`Agudeza visual disminuida${con}`, 'warn'] : [`Agudeza visual muy disminuida${con}`, 'danger'];
}
export function sugerenciasVision(v: VisionEval): Sugerencia[] {
  const out: Sugerencia[] = [], i = interpretar(v);
  if (i && i[1] !== 'ok') out.push([`${i[0]} (OD ${v.od_sc} · OI ${v.oi_sc} sin corrección)`, i[1] === 'danger' ? 'severa' : 'moderada']);
  if (v.lentes === 'si' && v.od_cc && v.oi_cc && Math.max(denom(v.od_cc), denom(v.oi_cc)) > 30) out.push(['Defecto refractivo no corregido completamente con lentes', 'moderada']);
  if (v.colores === 'alterada') out.push(['Alteración de la visión cromática (Ishihara)', 'moderada']);
  return out;
}

export function Vision({ f }: { f: Fe }) {
  const v = f.ex.vision, set = (x: Partial<VisionEval>) => f.ponerEx('vision', { ...v, ...x }), i = interpretar(v);
  const sel = (c: Ojo, lbl: string) => (
    <select className="ck-select" aria-label={lbl} value={v[c]} disabled={f.ro || (c.endsWith('cc') && v.lentes !== 'si')} onChange={(e) => set({ [c]: e.target.value })}>
      <option value="">—</option>{SNELLEN.map((x) => <option key={x} value={x}>{x}</option>)}</select>);
  return (
    <Seccion id="vision" f={f} sugerencias={sugerenciasVision(v)}
      extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="check-check" onClick={() => set({ od_sc: '20/20', oi_sc: '20/20', colores: v.colores || 'normal' })}>20/20 ambos ojos</Boton>}>
      <div className="ev-vis">
        <div className="ev-vis__tabla" role="table" aria-label="Agudeza visual (Snellen)">
          <div role="row" className="ev-vis__h"><span role="columnheader" /><span role="columnheader">Ojo derecho (OD)</span><span role="columnheader">Ojo izquierdo (OI)</span></div>
          <div role="row"><span role="rowheader">Sin corrección</span>{sel('od_sc', 'OD sin corrección')}{sel('oi_sc', 'OI sin corrección')}</div>
          <div role="row" className={v.lentes === 'si' ? '' : 'is-off'}><span role="rowheader">Con corrección</span>{sel('od_cc', 'OD con corrección')}{sel('oi_cc', 'OI con corrección')}</div>
        </div>
        <div className="ev-vis__lado">
          <div className="ck-field"><span className="ck-label">¿Usa lentes o contactos?</span>
            <div className="ev-tri" role="group" aria-label="Usa lentes">
              <button type="button" className="ev-tri__opt ev-tri__opt--si" aria-pressed={v.lentes === 'si'} disabled={f.ro} onClick={() => set({ lentes: v.lentes === 'si' ? '' : 'si' })}><Icono n="check" /> Sí</button>
              <button type="button" className="ev-tri__opt ev-tri__opt--no" aria-pressed={v.lentes === 'no'} disabled={f.ro} onClick={() => set({ lentes: v.lentes === 'no' ? '' : 'no', od_cc: '', oi_cc: '' })}><Icono n="x" /> No</button>
            </div></div>
          <div className="ck-field"><span className="ck-label">Visión de colores</span>
            <div className="ev-chips" role="radiogroup" aria-label="Visión de colores">
              {VISION_COLORES.map(([k, l, t]) => <button key={k} type="button" role="radio" aria-checked={v.colores === k} className={`ev-chip${v.colores === k ? ' is-on' : ''}`}
                style={{ ['--k' as string]: t === 'ok' ? '#059669' : t === 'warn' ? '#d97706' : '#64748b' }} disabled={f.ro} onClick={() => set({ colores: v.colores === k ? '' : k })}>{l}</button>)}
            </div></div>
          {i && <p className={`ev-vis__res is-${i[1]}`}><Icono n={i[1] === 'ok' ? 'eye' : 'eye-off'} /> {i[0]}</p>}
        </div>
      </div>
      <div className="ck-field ev-mt"><label className="ck-label" htmlFor="ev_vis_obs">Observaciones</label>
        <textarea id="ev_vis_obs" className="ck-textarea ev-ta" rows={2} maxLength={500} placeholder="Estereopsis, campos visuales, fondo de ojo…" value={v.obs} readOnly={f.ro} onChange={(e) => set({ obs: e.target.value })} /></div>
    </Seccion>
  );
}
