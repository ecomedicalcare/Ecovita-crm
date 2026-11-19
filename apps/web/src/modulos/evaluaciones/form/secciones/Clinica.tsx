import { EXAMEN_EVAL, estudiosGrupos, type FormEval } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { crm } from '../../api';
import { Seccion, Texto } from '../Seccion';
import { LabRx, sugerenciasLabRx } from './LabRx';
import type { Fe } from '../useFormEval';

/** Secciones 12 (examen físico con hallazgos normales) y 13 (estudios A–D: solicitar, «Normal» y resultado). */
export function Examen({ f }: { f: Fe }) {
  const normales = () => {
    const vacios = EXAMEN_EVAL.filter(([c]) => !f.txt(c).trim());
    if (vacios.length) f.poner(Object.fromEntries(vacios.map(([c, , , n]) => [c, n])));
    toast(vacios.length ? 'ok' : 'info', vacios.length ? `Se completaron ${vacios.length} hallazgo(s) con el texto normal` : 'No había campos vacíos');
  };
  return (
    <Seccion id="examen" f={f} extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="wand-sparkles" onClick={normales}>Hallazgos normales en los vacíos</Boton>}>
      <div className="ck-grid ev-exam">
        {EXAMEN_EVAL.map(([c, l, ph, , ic]) => (
          <div key={c} className="ck-field"><label className="ck-label" htmlFor={`ev_${c}`}><Icono n={ic} /> {l}</label>
            <textarea id={`ev_${c}`} className="ck-textarea ev-ta ev-ta--sm" rows={2} maxLength={255} placeholder={ph} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} /></div>))}
      </div>
    </Seccion>
  );
}

const OTROS_PH: Record<string, string> = { est_otros: 'Ej: Espirometría, Audiometría, Prueba de embarazo…', est_img_otros: 'Ej: Radiografía de columna, Ecocardiograma…', est_tox_otro: 'Ej: Panel de 10 sustancias, Alcohol en aliento…' };

export function Estudios({ f, d }: { f: Fe; d: FormEval }) {
  const grupos = estudiosGrupos(d.cfg.toxNormal);
  const todos = grupos.flatMap(([, , l]) => l);
  const normales = () => {
    const pend = todos.filter(([c]) => f.si(c) && !f.txt(`${c}_resultado`).trim());
    if (pend.length) f.poner(Object.fromEntries(pend.map(([c, , n]) => [`${c}_resultado`, n])));
    toast(pend.length ? 'ok' : 'info', pend.length ? `${pend.length} estudio(s) marcados como normales` : 'No hay estudios solicitados sin resultado');
  };
  return (
    <Seccion id="estudios" f={f} sugerencias={sugerenciasLabRx(f, d.paciente.sexo)} extra={<>
      {!f.ro && <Boton variante="ghost" tamano="sm" icono="check-check" onClick={normales}>Normales los solicitados sin resultado</Boton>}
      {d.id > 0 && <a className="ck-btn ck-btn--soft ck-btn--sm" href={crm.estudios(d.id)} target="_blank" rel="noopener"><Icono n="monitor" /> Abrir visor</a>}</>}>
      <div className="ev-est-head" aria-hidden="true"><span>Estudio <em>(marca para solicitar)</em></span><span>Normal</span><span>Resultado / descripción</span></div>
      {grupos.map(([g, tit, l, otro]) => (
        <div key={g} className={`ev-estg ev-estg--${g.toLowerCase()}`}>
          <div className="ev-estg__h"><span className="ev-estg__l">{g}</span> {tit}</div>
          <div className="ev-ests">
            {l.map(([c, label, normal]) => { const sol = f.si(c), res = f.txt(`${c}_resultado`), esNormal = !!res && res === normal; return (
              <div key={c} className={`ev-est${sol ? ' is-sol' : ''}`}>
                <label className="ev-est__sol"><input type="checkbox" checked={sol} disabled={f.ro}
                  onChange={(e) => f.poner(e.target.checked ? { [c]: true } : { [c]: false, ...(esNormal && { [`${c}_resultado`]: '' }) })} /><span className="ev-est__n">{label}</span></label>
                <label className="ev-est__nor" title={g === 'C' ? 'Marcar como negativo' : 'Marcar como normal y autocompletar'}><input type="checkbox" checked={esNormal} disabled={f.ro}
                  onChange={(e) => f.poner(e.target.checked ? { [c]: true, [`${c}_resultado`]: normal } : { [`${c}_resultado`]: '' })} /><span><Icono n="badge-check" /> {g === 'C' ? d.cfg.toxNormal : 'Normal'}</span></label>
                <input className={`ck-input ev-est__res${esNormal ? ' is-normal' : ''}`} maxLength={500} aria-label={`Resultado de ${label}`} readOnly={f.ro} value={res}
                  placeholder={g === 'C' ? 'Resultado (negativo / positivo / no concluyente)…' : 'Resultado o descripción...'}
                  onChange={(e) => f.poner({ [`${c}_resultado`]: e.target.value, ...(e.target.value.trim() && !sol && { [c]: true }) })} />
              </div>); })}
          </div>
          {otro && <Texto f={f} c={otro} label={g === 'C' ? 'Otro panel o prueba' : 'Otros'} ph={OTROS_PH[otro]} />}
        </div>))}
      <Texto f={f} c="est_obs" label="Observaciones sobre los estudios solicitados" ph="Ej: Ayuno de 8 horas, traer orina de la mañana…" max={1000} area />
      <LabRx f={f} sexo={d.paciente.sexo} />
      <p className="ev-help ev-help--sm"><Icono n="paperclip" /> {d.id ? 'Los archivos de laboratorio e imágenes se suben y ven en el visor.' : 'Guarda el borrador para adjuntar archivos.'}</p>
    </Seccion>
  );
}
