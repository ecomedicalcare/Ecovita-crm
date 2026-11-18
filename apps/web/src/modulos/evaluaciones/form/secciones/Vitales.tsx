import { Alternar, Icono } from '@/kit';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Secciones 10 y 11: signos vitales con semáforo en vivo (rangos orientativos de adultos; el médico decide) y
 * antropometría con IMC automático, clasificación OMS, barra y peso saludable para la talla (kg ↔ lbs).
 */
type Nivel = [string, 'ok' | 'warn' | 'danger' | 'info'] | null;
const n = (f: Fe, c: string) => { const x = parseFloat(f.txt(c).replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : null; };

export function semaforo(f: Fe): Record<string, Nivel> {
  const sis = n(f, 'sv_presion_sistolica'), dia = n(f, 'sv_presion_diastolica'), fc = n(f, 'sv_fc'), fr = n(f, 'sv_fr'), t = n(f, 'sv_temperatura'), o2 = n(f, 'sv_spo2');
  return {
    pa: !sis || !dia ? null : sis >= 180 || dia >= 120 ? ['Crisis hipertensiva', 'danger'] : sis >= 140 || dia >= 90 ? ['Hipertensión grado 2', 'danger']
      : sis >= 130 || dia >= 80 ? ['Hipertensión grado 1', 'warn'] : sis >= 120 ? ['Elevada', 'warn'] : sis < 90 || dia < 60 ? ['Hipotensión', 'info'] : ['Normal', 'ok'],
    fc: !fc ? null : [fc > 100 ? 'Taquicardia' : fc < 60 ? 'Bradicardia' : 'Normal', fc > 120 || fc < 45 ? 'danger' : fc > 100 || fc < 60 ? 'warn' : 'ok'],
    fr: !fr ? null : [fr > 20 ? 'Taquipnea' : fr < 12 ? 'Bradipnea' : 'Normal', fr > 24 || fr < 10 ? 'danger' : fr > 20 || fr < 12 ? 'warn' : 'ok'],
    temp: !t ? null : [t >= 38 ? 'Fiebre' : t >= 37.3 ? 'Febrícula' : t < 35 ? 'Hipotermia' : t < 36 ? 'Baja' : 'Normal', t >= 38 || t < 35 ? 'danger' : t >= 37.3 || t < 36 ? 'warn' : 'ok'],
    spo2: !o2 ? null : [o2 >= 95 ? 'Normal' : o2 >= 90 ? 'Hipoxemia leve' : 'Hipoxemia', o2 >= 95 ? 'ok' : o2 >= 90 ? 'warn' : 'danger'],
  };
}

function Vital({ f, nivel, ico, label, unidad, campos }: { f: Fe; nivel: Nivel; ico: string; label: string; unidad: string; campos: [string, string, number, number, number?][] }) {
  return (
    <div className={`ev-vital${nivel ? ` is-${nivel[1]}` : ''}`}>
      <span className="ev-vital__ico"><Icono n={ico} /></span>
      <span className="ck-label">{label} <small>{unidad}</small></span>
      <div className={campos.length > 1 ? 'ev-pa' : ''}>
        {campos.map(([c, ph, min, max, paso], i) => [i > 0 && <span key={`s${c}`}>/</span>,
          <input key={c} className="ck-input" type="number" inputMode="decimal" min={min} max={max} step={paso ?? 1} placeholder={ph} aria-label={`${label} ${i ? 'diastólica' : ''}`.trim()}
            value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} />])}
      </div>
      <span className={`ev-vital__lvl${nivel ? ` is-${nivel[1]}` : ''}`}>{nivel?.[0] ?? ''}</span>
    </div>
  );
}

export function Signos({ f }: { f: Fe }) {
  const s = semaforo(f);
  return (
    <Seccion id="signos" f={f}>
      <div className="ev-vitals">
        <Vital f={f} nivel={s.pa ?? null} ico="heart-pulse" label="Presión arterial" unidad="mmHg" campos={[['sv_presion_sistolica', '120', 50, 300], ['sv_presion_diastolica', '80', 30, 200]]} />
        <Vital f={f} nivel={s.fc ?? null} ico="activity" label="Frec. cardíaca" unidad="lpm" campos={[['sv_fc', '72', 20, 300]]} />
        <Vital f={f} nivel={s.fr ?? null} ico="wind" label="Frec. respiratoria" unidad="rpm" campos={[['sv_fr', '16', 5, 60]]} />
        <Vital f={f} nivel={s.temp ?? null} ico="thermometer" label="Temperatura" unidad="°C" campos={[['sv_temperatura', '36.5', 30, 45, 0.1]]} />
        <Vital f={f} nivel={s.spo2 ?? null} ico="droplet" label="Saturación O₂" unidad="%" campos={[['sv_spo2', '98', 50, 100]]} />
      </div>
      <p className="ev-help ev-help--sm"><Icono n="info" /> Interpretación orientativa con rangos de referencia para adultos; el criterio del médico prevalece.</p>
    </Seccion>
  );
}

const clasIMC = (imc: number, edad: number | null): [string, string] => {
  if (edad != null && edad > 0 && edad < 18) return imc < 16 ? ['Bajo peso severo', 'info'] : imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : ['Obesidad', 'danger'];
  return imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : imc < 35 ? ['Obesidad grado I', 'danger'] : imc < 40 ? ['Obesidad grado II', 'danger'] : ['Obesidad grado III', 'danger'];
};

export function Antropo({ f, edad }: { f: Fe; edad: number | null }) {
  const talla = n(f, 'sv_talla'), k = f.unidad === 'lbs' ? 2.20462 : 1, imc = f.imc;
  const [cls, tono] = imc ? clasIMC(imc, edad) : ['—', ''];
  return (
    <Seccion id="antropo" f={f}>
      <div className="ev-antro">
        <div className="ck-field">
          <div className="ev-lblrow"><label className="ck-label" htmlFor="ev_peso">Peso ({f.unidad})</label>
            <Alternar etiqueta="Unidad de peso" valor={f.unidad} onCambiar={(u) => !f.ro && f.cambiarUnidad(u as 'kg' | 'lbs')} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lbs', etiqueta: 'lbs' }]} /></div>
          <input id="ev_peso" className="ck-input" type="number" inputMode="decimal" min={1} max={700} step={0.1} placeholder={f.unidad === 'kg' ? '70.0' : '154.3'}
            value={f.txt('sv_peso')} readOnly={f.ro} onChange={(e) => f.poner({ sv_peso: e.target.value })} />
        </div>
        <div className="ck-field"><label className="ck-label" htmlFor="ev_talla">Talla (cm)</label>
          <input id="ev_talla" className="ck-input" type="number" inputMode="decimal" min={40} max={250} placeholder="170" value={f.txt('sv_talla')} readOnly={f.ro} onChange={(e) => f.poner({ sv_talla: e.target.value })} /></div>
        <div className="ck-field"><span className="ck-label">IMC (kg/m²)</span><b className="ev-imc__val">{imc ? imc.toFixed(1) : 'Auto'}</b></div>
        <div className="ev-imc">
          <div className="ev-imc__top"><span className="ck-label">Clasificación OMS</span><b className={`ev-imc__cls${tono ? ` is-${tono}` : ''}`}>{cls}</b></div>
          <div className="ev-imc__bar" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" />
            {imc && <span className="ev-imc__mk" style={{ left: `${Math.max(0, Math.min(100, ((imc - 12) / 30) * 100))}%` }}>{imc.toFixed(1)}</span>}</div>
          <div className="ev-imc__esc"><span>18.5</span><span>25</span><span>30</span></div>
          {talla && <div className="ev-imc__ideal"><Icono n="target" /> Peso saludable para {talla} cm: <b>{((talla / 100) ** 2 * 18.5 * k).toFixed(1)} – {((talla / 100) ** 2 * 25 * k).toFixed(1)} {f.unidad}</b></div>}
        </div>
      </div>
      <details className="ev-details"><summary><Icono n="ruler" /> Fórmulas antropométricas de referencia</summary>
        <div className="ev-details__b"><b>Fórmulas IMC</b><br />IMC = Peso(kg) / Talla(m)² · P máx = Talla(m)² × 25 · P mín = Talla(m)² × 18.5<br /><br />
          <b>Clasificación OMS (adultos)</b><br />&lt;18.5 Bajo peso · 18.5–24.9 Normal · 25–29.9 Sobrepeso · 30–34.9 Obesidad I · 35–39.9 Obesidad II · ≥40 Obesidad III</div></details>
    </Seccion>
  );
}
