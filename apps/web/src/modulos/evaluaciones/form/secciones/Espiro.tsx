import { leerEspiro, type EspiroEval, type Extraido, type FormEval } from '@ecovita/shared';
import { Boton, Icono, Interruptor } from '@/kit';
import { Adjuntos } from '../Adjuntos';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Espirometría (evaluacion-2b): FVC y FEV1 (litros y % del predicho) y FEV1/FVC, que se calcula solo si faltan; patrón
 * (normal, obstructivo, restrictivo o mixto) con su gravedad por FEV1 % y calidad de la prueba (A–F).
 */
type Num = 'fvc' | 'fvc_pct' | 'fev1' | 'fev1_pct' | 'ratio';
const CAMPOS: [Num, string, string, number][] = [['fvc', 'FVC', 'L', 0.01], ['fvc_pct', 'FVC', '% pred.', 1], ['fev1', 'FEV1', 'L', 0.01], ['fev1_pct', 'FEV1', '% pred.', 1], ['ratio', 'FEV1/FVC', '%', 1]];

export function Espiro({ f, d }: { f: Fe; d: FormEval }) {
  const p = f.ex.pruebas, s = p.espiro;
  const set = (c: Partial<EspiroEval>) => {
    const n = { ...s, ...c };
    if (('fvc' in c || 'fev1' in c) && n.fvc && n.fev1) n.ratio = Math.round((n.fev1 / n.fvc) * 1000) / 10; // FEV1/FVC automático
    f.ponerEx('pruebas', { ...p, espiro: n });
  };
  const aplicar = (r: Extraido) => r.espiro && f.ponerEx('pruebas', { ...p, espiro: { ...s, hecha: true, ...Object.fromEntries(Object.entries(r.espiro).filter(([, v]) => v != null)) } });
  const l = leerEspiro(s), sug: Sugerencia[] = l && l[2] ? [[l[0], l[2]]] : [];
  return (
    <Seccion id="espiro" f={f} sugerencias={sug}
      extra={<Interruptor etiqueta="Se realizó" checked={s.hecha} disabled={f.ro} onChange={(e) => set({ hecha: e.target.checked })} />}>
      {!s.hecha ? <p className="ev-noap"><Icono n="circle-slash" /> No se realizó espirometría en esta evaluación.
        {!f.ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => set({ hecha: true })}>Registrar espirometría</Boton>}</p> : <>
        <div className="ev-esp">
          {CAMPOS.map(([k, t, u, paso]) => (
            <label key={k} className="ck-field"><span className="ck-label">{t} <small>{u}</small></span>
              <span className="ev-am__u"><input className="ck-input" type="number" inputMode="decimal" step={paso} value={s[k] ?? ''} readOnly={f.ro}
                onChange={(e) => set({ [k]: e.target.value === '' ? null : Number(e.target.value) })} /><span>{u === '% pred.' ? '%' : u}</span></span></label>))}
          <label className="ck-field"><span className="ck-label">Calidad</span>
            <select className="ck-select" value={s.calidad} disabled={f.ro} onChange={(e) => set({ calidad: e.target.value })}>
              <option value="">—</option>{['A', 'B', 'C', 'D', 'E', 'F'].map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        </div>
        {l && <p className={`ev-vis__res is-${l[1] === 'info' ? 'ok' : l[1]}`}><Icono n="wind" /> {l[0]}{s.ratio != null && <small> · FEV1/FVC {s.ratio} %</small>}</p>}
        <p className="ev-help ev-help--sm"><Icono n="info" /> FEV1/FVC &lt; 70 % = obstructivo; FVC &lt; 80 % del predicho = restrictivo; ambos = mixto. La gravedad sale del FEV1 %.</p>
        <label className="ck-field ev-mt"><span className="ck-label">Observaciones</span><textarea className="ck-textarea ev-ta" rows={2} maxLength={500} value={s.obs} readOnly={f.ro}
          placeholder="Broncodilatador, colaboración del paciente, tabaquismo…" onChange={(e) => set({ obs: e.target.value })} /></label>
      </>}
      <Adjuntos d={d} categoria="espirometria" ro={f.ro} aplicar={aplicar} />
    </Seccion>
  );
}
