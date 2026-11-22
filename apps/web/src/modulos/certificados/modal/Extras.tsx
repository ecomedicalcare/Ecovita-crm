import { Icono, Interruptor } from '@/kit';
import { MESES_C } from '../util';
import { diasVigencia, fechaFin, type FormCert } from './estado';
import { imcColor, imcOms } from './texto';

/** Campos por tipo (académico, laboral con incapacidad, viaje), signos vitales, antropometría + IMC, vigencia del QR y observaciones. */
type Poner = (c: Partial<FormCert>) => void;
const Campo = ({ l, children, full }: { l: React.ReactNode; children: React.ReactNode; full?: boolean }) => <div className={`sw3-fgroup${full ? ' sw3-fgroup--full' : ''}`}><label>{l}</label>{children}</div>;
const opc = <small className="sw3-opc">(opcional)</small>;

export function PorTipo({ f, poner, incap }: { f: FormCert; poner: Poner; incap: (v: boolean) => void }) {
  if (f.tipo === 'academico') return (
    <div className="sw3-section"><div className="sw3-legend"><Icono n="graduation-cap" /> Datos del Certificado Académico</div>
      <div className="sw3-grid2">
        <Campo full l={<>Diagnóstico / Motivo {opc}</>}><textarea className="ck-input" rows={2} value={f.dx} onChange={(e) => poner({ dx: e.target.value })} placeholder="Motivo del certificado académico..." /></Campo>
        <Campo l={<>Fecha Inicio {opc}</>}><input type="date" className="ck-input" value={f.fi} onChange={(e) => poner({ fi: e.target.value })} /></Campo>
        <Campo l={<>Fecha Fin {opc}</>}><input type="date" className="ck-input" value={f.ff} onChange={(e) => poner({ ff: e.target.value })} /></Campo>
      </div></div>);
  if (f.tipo === 'laboral') return (
    <div className="sw3-section"><div className="sw3-legend"><Icono n="briefcase" /> Datos Laborales</div>
      <label className="sw3-chk"><input type="checkbox" checked={f.incap} onChange={(e) => incap(e.target.checked)} /><Icono n="stethoscope" /> Es un certificado de incapacidad / reposo médico</label>
      {f.incap && <div className="sw3-grid2">
        <Campo full l="Diagnóstico"><textarea className="ck-input" rows={2} value={f.dx} onChange={(e) => poner({ dx: e.target.value })} /></Campo>
        <Campo l="Fecha Inicio"><input type="date" className="ck-input" value={f.fi} onChange={(e) => poner({ fi: e.target.value, ff: fechaFin(e.target.value, f.diasRep) || f.ff })} /></Campo>
        <Campo l="Días de reposo"><input type="number" min={1} className="ck-input" value={f.diasRep} onChange={(e) => poner({ diasRep: e.target.value, ff: fechaFin(f.fi, e.target.value) || f.ff })} /></Campo>
        <Campo l={<>Fecha Fin <small className="sw3-opc">(auto)</small></>}><input type="date" className="ck-input sw3-ro" value={f.ff} readOnly /></Campo>
      </div>}
    </div>);
  if (f.tipo === 'viaje') return (
    <div className="sw3-section"><div className="sw3-legend"><Icono n="plane" /> Aptitud para Viajar</div>
      <div className="sw3-apto">
        <label className="is-ok"><input type="radio" name="sw_apto_viaje" checked={f.aptoViaje} onChange={() => poner({ aptoViaje: true })} /><Icono n="circle-check" /> Apto para viajar</label>
        <label className="is-no"><input type="radio" name="sw_apto_viaje" checked={!f.aptoViaje} onChange={() => poner({ aptoViaje: false })} /><Icono n="circle-x" /> No Apto</label>
      </div></div>);
  return null;
}

const Num = ({ l, u, v, set, min, max, ph, step }: { l: string; u: string; v: string; set: (s: string) => void; min: number; max: number; ph: string; step?: number }) => (
  <div className="sw3-sv-item"><label>{l} <small>{u}</small></label><input type="number" className="ck-input" min={min} max={max} step={step} placeholder={ph} value={v} onChange={(e) => set(e.target.value)} /></div>);

export function Signos({ f, poner }: { f: FormCert; poner: Poner }) {
  const kg = f.unidad === 'lbs' ? (parseFloat(f.peso) || 0) * 0.453592 : parseFloat(f.peso) || 0, m = (parseFloat(f.talla) || 0) / 100;
  const imc = kg > 0 && m > 0 ? kg / (m * m) : 0, cls = imc ? imcOms(imc, Number(f.pac?.edad) || 0) : '';
  const unidad = (u: 'kg' | 'lbs') => { if (u === f.unidad) return; const p = parseFloat(f.peso) || 0;
    poner({ unidad: u, peso: p > 0 ? (u === 'lbs' ? p * 2.20462 : p / 2.20462).toFixed(1) : f.peso }); };
  return (
    <div className="sw3-par">
      <div className="sw3-section">
        <div className="sw3-legend sw3-legend--fila"><span><Icono n="chart-column" /> Signos Vitales</span>
          <Interruptor checked={f.svIncluir} onChange={(e) => poner({ svIncluir: e.target.checked })} aria-label="Incluir los signos vitales en el PDF" etiqueta={<small className="sw3-enpdf">En el PDF</small>} /></div>
        {f.svIncluir && <div className="sw3-sv-grid">
          <Num l="TA Sist." u="mmHg" v={f.ta_s} set={(x) => poner({ ta_s: x })} min={50} max={300} ph="120" />
          <Num l="TA Diast." u="mmHg" v={f.ta_d} set={(x) => poner({ ta_d: x })} min={30} max={200} ph="80" />
          <Num l="FC" u="l/m" v={f.fc} set={(x) => poner({ fc: x })} min={20} max={250} ph="80" />
          <Num l="Resp" u="r/m" v={f.resp} set={(x) => poner({ resp: x })} min={5} max={60} ph="16" />
        </div>}
      </div>
      <div className="sw3-section">
        <div className="sw3-legend sw3-legend--fila"><span><Icono n="scale" /> Antropometría e IMC</span>
          <Interruptor checked={f.antroIncluir} onChange={(e) => poner({ antroIncluir: e.target.checked })} aria-label="Incluir la antropometría en el PDF" etiqueta={<small className="sw3-enpdf">En el PDF</small>} /></div>
        {f.antroIncluir && <>
          <div className="sw3-sv-grid">
            <Num l="Peso" u={f.unidad} v={f.peso} set={(x) => poner({ peso: x })} min={1} max={700} step={0.1} ph={f.unidad === 'kg' ? '70.0' : '154.3'} />
            <Num l="Talla" u="cm" v={f.talla} set={(x) => poner({ talla: x })} min={30} max={250} step={0.1} ph="—" />
            <div className="sw3-sv-item"><label>IMC <small>kg/m²</small></label><input className="ck-input sw3-ro sw3-b" readOnly value={imc ? imc.toFixed(1) : ''} placeholder="Auto" /></div>
            <div className="sw3-sv-item"><label>Clasif. OMS</label><input className="ck-input sw3-ro sw3-b" readOnly value={cls} placeholder="—" style={{ color: cls ? imcColor(cls) : undefined }} /></div>
          </div>
          <div className="sw3-centro"><span className="sw3-switch sw3-switch--sm" role="radiogroup" aria-label="Unidad de peso">
            {(['kg', 'lbs'] as const).map((u) => <button type="button" key={u} role="radio" aria-checked={f.unidad === u} className={f.unidad === u ? 'is-on' : ''} onClick={() => unidad(u)}>{u}</button>)}
          </span></div>
        </>}
      </div>
    </div>
  );
}

export function Vigencia({ f, poner }: { f: FormCert; poner: Poner }) {
  const dias = diasVigencia(f), v = new Date(); v.setDate(v.getDate() + dias);
  const dCustom = f.vig === 'custom' ? parseInt(f.vigCustom, 10) || 0 : dias;
  return (
    <div className="sw3-par">
      <div className="sw3-section">
        <div className="sw3-legend"><Icono n="timer" /> Vigencia del QR</div>
        <div className="sw3-vig-opts" role="radiogroup" aria-label="Vigencia">
          {['30', '60', '90', '180'].map((d) => <button type="button" key={d} role="radio" aria-checked={f.vig === d} className={`sw3-vig-opt${f.vig === d ? ' is-on' : ''}`} onClick={() => poner({ vig: d })}>{d} días</button>)}
          <label className={`sw3-vig-opt${f.vig === 'custom' ? ' is-on' : ''}`}>Otro:
            <input type="number" min={1} max={3650} placeholder="días" value={f.vigCustom} onFocus={() => poner({ vig: 'custom' })} onChange={(e) => poner({ vig: 'custom', vigCustom: e.target.value })} /></label>
        </div>
        {dCustom > 0 && <div className="sw3-vig-prev"><Icono n="timer" /> Vence el <strong>{String(v.getDate()).padStart(2, '0')} {MESES_C[v.getMonth()]} {v.getFullYear()}</strong> ({dias} días)</div>}
      </div>
      <div className="sw3-section">
        <div className="sw3-legend"><Icono n="message-circle" /> Observaciones <small className="sw3-opc">(opcional)</small></div>
        <textarea className="ck-input sw3-obs" rows={3} value={f.obs} onChange={(e) => poner({ obs: e.target.value })} placeholder="Salen al final del texto del certificado…" aria-label="Observaciones" />
      </div>
    </div>
  );
}
