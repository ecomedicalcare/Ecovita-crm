import { useRef, useState } from 'react';
import { TEXTOS_EVAL } from '@ecovita/shared';
import { Alternar, Icono, Interruptor, nf, Deslizable } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './certificados.css';
import './evaluaciones.css';

/**
 * Documentos clínicos › Evaluación Médica = pestaña «evaluaciones» del CRM (RONDA 48, la vista que le gusta a Carlos):
 * pulso del mes, Formulario (vigencia, antidopaje, observaciones, reglas), Firma y PDF (sello debajo o al lado) y la
 * Declaración del paciente con la hoja en vivo (motivo general o laboral). Lo leen el formulario y el PDF de Evaluación médica.
 */
type K = keyof typeof TEXTOS_EVAL;
const REGLA = ({ s, k, ico, t, d }: { s: Seccion; k: string; ico: string; t: string; d: string }) => (
  <label className={`cfg-ct-auth__item${s.b<boolean>(k) ? ' is-on' : ''}`}><span className="cfg-ct-auth__ico"><Icono n={ico} /></span>
    <span className="cfg-ct-auth__t"><b>{t}</b><small>{d}</small></span><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></label>);

function Texto({ s, k, titulo, filas, hint }: { s: Seccion; k: K; titulo: string; filas: number; hint?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null), v = s.b<string>(k);
  const insertar = (x: string) => {
    const el = ref.current, i = el?.selectionStart ?? v.length, f = el?.selectionEnd ?? i;
    s.poner(k, (v.slice(0, i) + x + v.slice(f)).slice(0, 2000));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + x.length, i + x.length); });
  };
  return (
    <div className="ck-field">
      <div className="cfg-ev-lbl"><span className="ck-lbl">{titulo}</span><button type="button" className="cfg-ev-rest" onClick={() => s.poner(k, TEXTOS_EVAL[k])}><Icono n="rotate-ccw" /> El de siempre</button></div>
      <textarea ref={ref} className="ck-textarea" rows={filas} maxLength={2000} value={v} onChange={(e) => s.poner(k, e.target.value)} aria-label={titulo} />
      <div className="cfg-tv-vars"><small className="cfg-hint">Insertar:</small>{['{paciente}', '{clinica}', '{empresa}'].map((x) => <button key={x} type="button" onClick={() => insertar(x)}>{x}</button>)}</div>
      {hint && <small className="cfg-hint">{hint}</small>}
    </div>
  );
}

function Hoja({ s }: { s: Seccion }) {
  const [motivo, setMotivo] = useState('general'), lab = motivo === 'laboral', e = s.d!.extra as Record<string, string>;
  const r = (t: string) => t.replace(/\{paciente\}/g, 'Juan Ejemplo Rosario').replace(/\{clinica\}/g, e.clinica ?? '').replace(/\{empresa\}/g, 'Empresa Ejemplo SRL');
  const v = s.b<number>('eval_vigencia_dias_default'), fin = new Date(); fin.setDate(fin.getDate() + v);
  const lado = s.b<string>('eval_pdf_sello_posicion') === 'lado', on = (k: string) => s.b<boolean>(k);
  return (
    <aside className="cfg-ct-hoja-wrap" aria-label="Vista previa del cierre de la evaluación">
      <div className="cfg-ev-hoja-tit"><span className="cfg-prev__t"><Icono n="eye" /> Así se ve</span>
        <Alternar etiqueta="Motivo de ejemplo" valor={motivo} onCambiar={setMotivo} opciones={[{ valor: 'general', etiqueta: 'General' }, { valor: 'laboral', etiqueta: 'Laboral' }]} /></div>
      <div className="cfg-ev-hoja">
        <header><b>EVALUACIÓN MÉDICA</b><span>Juan Ejemplo Rosario · <em>{lab ? 'Laboral y pre-empleo' : 'Chequeo general'}</em></span></header>
        <div className="cfg-ev-hoja__fila"><span>Observaciones</span><p>{s.b<string>('eval_obs_default') || <i>(en blanco)</i>}</p></div>
        {(lab || on('eval_aptitud_siempre')) && <div className="cfg-ev-hoja__fila"><span>Aptitud laboral</span><p><b className="cfg-ev-apto">APTO</b> para el puesto solicitado</p></div>}
        <div className="cfg-ev-hoja__fila"><span>Antidopaje</span><p>{['THC', 'COC', 'AMP', 'OPI', 'PCP'].map((x) => `${x}: ${s.b<string>('eval_tox_normal_texto') || 'Negativo'}`).join(' · ')}</p></div>
        <div className="cfg-ev-hoja__vig">{v ? `Vigente hasta el ${fin.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : 'Sin vigencia'}</div>
        <div className={`cfg-ev-hoja__med${lado ? ' is-lado' : ''}`}>
          <div className={`cfg-ev-hoja__firma${on('eval_pdf_firma') ? '' : ' is-off'}`}><svg viewBox="0 0 120 30" aria-hidden="true"><path d="M4 22c10-14 16-16 18-8s-4 12 2 6 10-14 14-10-2 12 6 6 8-8 12-4 4 6 12 2 10-6 16-4 12 2 18 0" fill="none" stroke="#1e3a8a" strokeWidth="1.6" /></svg><span>Dra. Ana Pérez · Médico evaluador</span></div>
          <div className={`cfg-ev-hoja__sello${on('eval_pdf_sello_medico') ? '' : ' is-off'}`}><span>DRA. ANA PÉREZ<br />EXEQ. 000-00</span></div>
        </div>
        <div className="cfg-ev-hoja__decl"><b>Declaración del paciente</b><p>{r(s.b<string>('eval_texto_declaracion'))}</p>{lab && <p>{r(s.b<string>('eval_texto_autorizacion'))}</p>}
          <div className="cfg-ev-hoja__fpac"><span />Firma del paciente</div></div>
        {on('eval_pdf_confidencial') && <p className="cfg-ev-hoja__conf">{r(s.b<string>('eval_texto_confidencial'))}</p>}
      </div>
    </aside>
  );
}

export function Evaluaciones() {
  const s = useSeccion('evaluaciones');
  return (
    <MarcoSeccion s={s} titulo="configuración de Evaluación Médica">{() => {
      const e = s.d!.extra as Record<string, number>, v = s.b<number>('eval_vigencia_dias_default'), fin = new Date(); fin.setDate(fin.getDate() + v);
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main cfg-ev-pulso"><svg className="cfg-ev-ecg" viewBox="0 0 160 40" aria-hidden="true"><path d="M0 22h34l6-10 6 22 7-30 6 18h20l5-6 5 6h71" /></svg>
            <div><small>Este mes</small><b>{nf(e.mes ?? 0)}</b><span>{nf(e.hoy ?? 0)} hoy · {nf(e.borradores ?? 0)} sin firmar</span></div></div>
          <div><small>Vigencia por defecto</small><b>{v ? `${v} días` : 'Sin vigencia'}</b><span>se cambia en cada evaluación</span></div>
          <div><small>Aptitud laboral</small><b>{s.b<boolean>('eval_aptitud_siempre') ? 'Siempre' : 'Solo laboral'}</b><span>cuándo aparece en el formulario</span></div>
        </section>
        <Deslizable como="nav" className="cfg-hor-nav" aria-label="Secciones de Evaluación médica">
          <a href="#cfgEvForm1"><Icono n="clipboard-list" /> Formulario</a><a href="#cfgEvPdf"><Icono n="pen-line" /> Firma y PDF</a><a href="#cfgEvTextos"><Icono n="signature" /> Declaración</a>
        </Deslizable>
        <div className="cfg-ct-lay">
          <div className="ck-apilado">
            <Tarjeta id="cfgEvForm1" icono="clipboard-list" tinte="teal" titulo="Formulario de evaluación" desc="Con qué empieza una evaluación nueva">
              <div className="cfg-ct-vig__top"><span className="ck-lbl">Vigencia</span>
                <input type="number" className="ck-input cfg-ct-vig__n" min={0} max={3650} value={v} onChange={(ev) => s.poner('eval_vigencia_dias_default', Math.max(0, Math.min(3650, Math.round(Number(ev.target.value)) || 0)))} aria-label="Días de vigencia" /> <span>días</span>
                <div className="cfg-ct-chips">{([[0, 'Sin vigencia'], [30, '30'], [90, '90'], [180, '180'], [365, '1 año']] as const).map(([d, t]) => <button key={d} type="button" className={d === v ? 'is-on' : ''} onClick={() => s.poner('eval_vigencia_dias_default', d)}>{t}</button>)}</div></div>
              <small className="cfg-hint">{v ? `Una evaluación de hoy vencería el ${fin.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}.` : 'Las evaluaciones no vencen (0 días).'}</small>
              <label className="ck-field"><span className="ck-lbl">Antidopaje sin hallazgos</span>
                <input className="ck-input" maxLength={60} value={s.b<string>('eval_tox_normal_texto')} onChange={(ev) => s.poner('eval_tox_normal_texto', ev.target.value)} />
                <div className="cfg-ev-tox" aria-hidden="true">{['THC', 'COC', 'AMP', 'OPI', 'PCP'].map((x) => <span key={x}><b>{x}</b><em>{s.b<string>('eval_tox_normal_texto') || 'Negativo'}</em></span>)}</div>
                <small className="cfg-hint">Lo que pone el botón «Negativo» del antidopaje.</small></label>
              <label className="ck-field"><span className="ck-lbl">Observaciones médicas por defecto</span>
                <textarea className="ck-textarea" rows={2} maxLength={2000} value={s.b<string>('eval_obs_default')} onChange={(ev) => s.poner('eval_obs_default', ev.target.value)} />
                <small className="cfg-hint">Vacío: el campo empieza en blanco.</small></label>
              <div className="cfg-ct-auth">
                <REGLA s={s} k="eval_examen_normal_nuevo" ico="heart-pulse" t="Examen físico normal al empezar" d="Cada sistema arranca con su texto normal; el médico cambia solo lo que encuentre" />
                <REGLA s={s} k="eval_aptitud_siempre" ico="briefcase-medical" t="Aptitud laboral en todas" d="Apagado: solo aparece cuando el motivo es «Laboral y pre-empleo»" />
              </div>
            </Tarjeta>
            <Tarjeta id="cfgEvPdf" icono="pen-line" titulo="Firma y PDF" desc="Cómo cierra el documento impreso">
              <div className="cfg-ct-auth">
                <REGLA s={s} k="eval_pdf_firma" ico="pen-line" t="Firma del médico" d="La imagen de la firma, si el médico la cargó" />
                <REGLA s={s} k="eval_pdf_sello_medico" ico="badge-check" t="Sello del médico" d="El sello personal (también el de la carpeta de sellos)" />
                <REGLA s={s} k="eval_pdf_confidencial" ico="lock" t="Nota de confidencialidad" d="Letra pequeña al final, después de la firma del paciente" />
              </div>
              <span className="ck-lbl">Sello del médico</span>
              <div className="cfg-ev-pos" role="radiogroup" aria-label="Posición del sello del médico">{([['debajo', 'Debajo de la firma'], ['lado', 'Al lado de la firma']] as const).map(([val, t]) => (
                <button key={val} type="button" role="radio" aria-checked={s.b<string>('eval_pdf_sello_posicion') === val} className={`cfg-ev-pos__op${s.b<string>('eval_pdf_sello_posicion') === val ? ' is-on' : ''}`}
                  onClick={() => s.poner('eval_pdf_sello_posicion', val)}><span className={`cfg-ev-pos__dib is-${val}`}><i className="f" /><i className="s" /></span><b>{t}</b></button>))}</div>
              <small className="cfg-hint">Los tamaños de firma y sello están en Médicos y especialidades.</small>
            </Tarjeta>
            <Tarjeta id="cfgEvTextos" icono="signature" tinte="violet" titulo="Declaración del paciente" desc="{paciente}, {clinica} y {empresa} se reemplazan solos. Vacío = el texto de siempre.">
              <Texto s={s} k="eval_texto_declaracion" titulo="Declaración (todas las evaluaciones)" filas={3} />
              <Texto s={s} k="eval_texto_autorizacion" titulo="Autorización para entregar resultados (solo laboral y pre-empleo)" filas={4} hint="Va dentro de la declaración: el paciente firma una sola vez." />
              <Texto s={s} k="eval_texto_confidencial" titulo="Nota de confidencialidad" filas={3} />
            </Tarjeta>
          </div>
          <Hoja s={s} />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
