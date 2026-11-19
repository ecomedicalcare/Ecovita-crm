import { Alternar, Icono } from '@/kit';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';
import { n } from './Vitales';

/**
 * Antropometría e IMC (rehecha a pedido de Carlos): cuatro columnas (peso, talla, IMC y clasificación OMS) que comparten
 * tres filas: 1) etiqueta con su selector de unidad, 2) el valor, 3) la ayuda. Como las filas son de la cuadrícula
 * (subgrid) y no de cada columna, todo queda alineado en su fila en cualquier ancho; en angosto pasa a 2 y 1 columna.
 */
const clasIMC = (imc: number, edad: number | null): [string, string] => {
  if (edad != null && edad > 0 && edad < 18) return imc < 16 ? ['Bajo peso severo', 'info'] : imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : ['Obesidad', 'danger'];
  return imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : imc < 35 ? ['Obesidad grado I', 'danger'] : imc < 40 ? ['Obesidad grado II', 'danger'] : ['Obesidad grado III', 'danger'];
};
const LBS = 2.20462;

export function Antropo({ f, edad }: { f: Fe; edad: number | null }) {
  const cm = n(f, 'sv_talla'), k = f.unidad === 'lbs' ? LBS : 1, imc = f.imc, ft = f.ex.talla_unidad === 'ft';
  const [cls, tono] = imc ? clasIMC(imc, edad) : ['Sin datos', ''];
  const sug: Sugerencia[] = imc && tono !== 'ok' ? [[`IMC ${imc.toFixed(1)}: ${cls.toLowerCase()}`, tono === 'danger' ? 'moderada' : 'leve']] : [];
  const tot = cm ? cm / 2.54 : 0, pies = cm ? Math.floor(tot / 12) : '', pulg = cm ? Math.round((tot - Math.floor(tot / 12) * 12) * 10) / 10 : '';
  const deFt = (p: number, i: number) => f.poner({ sv_talla: p || i ? String(Math.round((p * 12 + i) * 2.54 * 10) / 10) : '' });
  const pesoKg = (Number(f.txt('sv_peso')) || 0) / k;
  return (
    <Seccion id="antropo" f={f} sugerencias={sug}>
      <div className="ev-am">
        <div className="ev-am__c">
          <div className="ev-am__h"><label className="ck-label" htmlFor="ev_peso">Peso</label>
            <Alternar etiqueta="Unidad de peso" valor={f.unidad} onCambiar={(u) => !f.ro && f.cambiarUnidad(u as 'kg' | 'lbs')} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lbs', etiqueta: 'lbs' }]} /></div>
          <div className="ev-am__v ev-am__u"><input id="ev_peso" className="ck-input" type="number" inputMode="decimal" min={1} max={700} step={0.1} placeholder={f.unidad === 'kg' ? '70.0' : '154.3'}
            value={f.txt('sv_peso')} readOnly={f.ro} onChange={(e) => f.poner({ sv_peso: e.target.value })} /><span>{f.unidad}</span></div>
          <small className="ev-am__a">{pesoKg > 0 && f.unidad === 'lbs' ? `= ${pesoKg.toFixed(1)} kg` : pesoKg > 0 ? `= ${(pesoKg * LBS).toFixed(1)} lbs` : 'Se guarda en kg'}</small>
        </div>
        <div className="ev-am__c">
          <div className="ev-am__h"><label className="ck-label" htmlFor="ev_talla">Talla</label>
            <Alternar etiqueta="Unidad de talla" valor={f.ex.talla_unidad} onCambiar={(u) => !f.ro && f.ponerEx('talla_unidad', u as 'cm' | 'ft')} opciones={[{ valor: 'cm', etiqueta: 'cm' }, { valor: 'ft', etiqueta: 'ft·in' }]} /></div>
          {ft ? <div className="ev-am__v ev-am__ft">
            <span className="ev-am__u"><input id="ev_talla" className="ck-input" type="number" inputMode="numeric" min={1} max={8} placeholder="5" aria-label="Pies" value={pies} readOnly={f.ro}
              onChange={(e) => deFt(Number(e.target.value) || 0, Number(pulg) || 0)} /><span>ft</span></span>
            <span className="ev-am__u"><input className="ck-input" type="number" inputMode="decimal" min={0} max={11.9} step={0.5} placeholder="7" aria-label="Pulgadas" value={pulg} readOnly={f.ro}
              onChange={(e) => deFt(Number(pies) || 0, Number(e.target.value) || 0)} /><span>in</span></span></div>
            : <div className="ev-am__v ev-am__u"><input id="ev_talla" className="ck-input" type="number" inputMode="decimal" min={40} max={250} placeholder="170" value={f.txt('sv_talla')} readOnly={f.ro}
              onChange={(e) => f.poner({ sv_talla: e.target.value })} /><span>cm</span></div>}
          <small className="ev-am__a">{cm ? (ft ? `= ${cm} cm` : `= ${pies} ft ${pulg} in`) : 'Se guarda en cm'}</small>
        </div>
        <div className="ev-am__c">
          <div className="ev-am__h"><span className="ck-label">IMC</span><small className="ev-am__m">kg/m²</small></div>
          <div className={`ev-am__v ev-am__imc${tono ? ` is-${tono}` : ''}`} aria-live="polite"><b>{imc ? imc.toFixed(1) : '—'}</b></div>
          <small className="ev-am__a">Automático (peso y talla)</small>
        </div>
        <div className="ev-am__c ev-am__c--oms">
          <div className="ev-am__h"><span className="ck-label">Clasificación OMS</span><b className={`ev-imc__cls${tono ? ` is-${tono}` : ''}`}>{cls}</b></div>
          <div className="ev-am__v ev-am__barra" aria-hidden="true">
            <div className="ev-imc__bar"><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" />
              {imc && <span className="ev-imc__mk" style={{ left: `${Math.max(0, Math.min(100, ((imc - 12) / 30) * 100))}%` }}>{imc.toFixed(1)}</span>}</div>
            <div className="ev-imc__esc"><span>18.5</span><span>25</span><span>30</span></div>
          </div>
          <small className="ev-am__a">{cm ? <><Icono n="target" /> Peso saludable: <b>{((cm / 100) ** 2 * 18.5 * k).toFixed(1)} – {((cm / 100) ** 2 * 25 * k).toFixed(1)} {f.unidad}</b></> : 'Con la talla se calcula el peso saludable'}</small>
        </div>
      </div>
      <details className="ev-details"><summary><Icono n="ruler" /> Fórmulas antropométricas de referencia</summary>
        <div className="ev-details__b"><b>Fórmulas IMC</b><br />IMC = Peso(kg) / Talla(m)² · P máx = Talla(m)² × 25 · P mín = Talla(m)² × 18.5<br /><br />
          <b>Clasificación OMS (adultos)</b><br />&lt;18.5 Bajo peso · 18.5–24.9 Normal · 25–29.9 Sobrepeso · 30–34.9 Obesidad I · 35–39.9 Obesidad II · ≥40 Obesidad III</div></details>
    </Seccion>
  );
}
