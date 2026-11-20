import { useState } from 'react';
import { ESPECIALIDADES_REF, SECCIONES_EVAL, SEVERIDADES_EVAL, type SeveridadEval } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Modal, toast } from '@/kit';
import { FilaAuto } from './Auto';
import type { Fe } from './useFormEval';

/**
 * Hallazgos y referidos de una sección (evaluacion-2a bis, «Agregar hallazgo» y «Agregar referido» del flujo de Carlos):
 * lista con su severidad, sugerencias de la propia sección (semáforo, IMC, visión) que se agregan con un toque, y un modal
 * para escribir uno nuevo o referir a un especialista. En evaluacion-2c el motor de hallazgos agrega los automáticos.
 */
export type Sugerencia = [texto: string, severidad: SeveridadEval];
const SEV = Object.fromEntries(SEVERIDADES_EVAL.map(([k, l, t]) => [k, [l, t]])) as Record<SeveridadEval, [string, string]>;
const TITULO = Object.fromEntries(SECCIONES_EVAL.map(([id, t]) => [id, t]));

export function Hallazgos({ f, sec, sugerencias = [] }: { f: Fe; sec: string; sugerencias?: Sugerencia[] }) {
  const [modal, setModal] = useState<'hallazgo' | 'referido' | null>(null);
  const hs = f.ex.hallazgos.map((h, i) => [h, i] as const).filter(([h]) => h.seccion === sec);
  const rs = f.ex.referidos.map((r, i) => [r, i] as const).filter(([r]) => r.seccion === sec);
  const auto = f.auto.filter((h) => h.seccion === sec);
  // Si el motor ya detectó algo en la sección, sus sugerencias de un toque sobran (el motor las trae con su CIE-10)
  const sug = f.ro || auto.length ? [] : sugerencias.filter(([t]) => !f.ex.hallazgos.some((h) => h.texto === t));
  if (f.ro && !hs.length && !rs.length && !auto.length) return null;
  const agregar = (texto: string, severidad: SeveridadEval) => f.ponerEx('hallazgos', [...f.ex.hallazgos, { seccion: sec, texto, severidad, origen: 'medico' }]);
  return (
    <div className="ev-hz">
      {auto.length > 0 && <ul className="ev-hz__l ev-auto__l">{auto.map((h) => <FilaAuto key={h.clave} f={f} h={h} />)}</ul>}
      {(hs.length > 0 || rs.length > 0) && <ul className="ev-hz__l">
        {hs.map(([h, i]) => <li key={`h${i}`} className={`ev-hz__i is-${h.severidad}`}><span className={`ck-tag ck-tag--${SEV[h.severidad][1]}`}>{SEV[h.severidad][0]}</span>
          <span className="ev-hz__t">{h.texto}</span>
          {!f.ro && <BotonIcono icono="x" etiqueta="Quitar hallazgo" onClick={() => f.ponerEx('hallazgos', f.ex.hallazgos.filter((_, j) => j !== i))} />}</li>)}
        {rs.map(([r, i]) => <li key={`r${i}`} className="ev-hz__i is-ref"><span className="ck-tag ck-tag--info"><Icono n="send" /> Referido</span>
          <span className="ev-hz__t"><b>{r.especialidad}</b>{r.motivo ? ` · ${r.motivo}` : ''}</span>
          {!f.ro && <BotonIcono icono="x" etiqueta="Quitar referido" onClick={() => f.ponerEx('referidos', f.ex.referidos.filter((_, j) => j !== i))} />}</li>)}
      </ul>}
      {sug.length > 0 && <div className="ev-hz__sug"><span><Icono n="lightbulb" /> Sugerido:</span>
        {sug.map(([t, s]) => <button key={t} type="button" className={`ev-hz__chip is-${s}`} onClick={() => { agregar(t, s); toast('ok', 'Hallazgo agregado'); }}><Icono n="plus" /> {t}</button>)}</div>}
      {!f.ro && <div className="ev-hz__acts">
        <Boton variante="ghost" tamano="sm" icono="file-search" onClick={() => setModal('hallazgo')}>Agregar hallazgo</Boton>
        <Boton variante="ghost" tamano="sm" icono="send" onClick={() => setModal('referido')}>Referir a especialista</Boton>
      </div>}
      <ModalHallazgo f={f} sec={sec} que={modal} cerrar={() => setModal(null)} />
    </div>
  );
}

function ModalHallazgo({ f, sec, que, cerrar }: { f: Fe; sec: string; que: 'hallazgo' | 'referido' | null; cerrar: () => void }) {
  const [texto, setTexto] = useState(''), [sev, setSev] = useState<SeveridadEval>('leve'), [esp, setEsp] = useState('');
  const ref = que === 'referido';
  const limpiar = () => { setTexto(''); setSev('leve'); setEsp(''); cerrar(); };
  const guardar = () => {
    if (ref ? !esp.trim() : !texto.trim()) { toast('warn', ref ? 'Escribe la especialidad.' : 'Describe el hallazgo.'); return; }
    if (ref) f.ponerEx('referidos', [...f.ex.referidos, { seccion: sec, especialidad: esp.trim(), motivo: texto.trim() }]);
    else f.ponerEx('hallazgos', [...f.ex.hallazgos, { seccion: sec, texto: texto.trim(), severidad: sev, origen: 'medico' }]);
    toast('ok', ref ? 'Referido agregado' : 'Hallazgo agregado'); limpiar();
  };
  return (
    <Modal abierto={!!que} onCerrar={limpiar} tamano="sm" icono={ref ? 'send' : 'file-search'} titulo={ref ? 'Referir a especialista' : 'Agregar hallazgo'} subtitulo={TITULO[sec]}
      onSubmit={(e) => { e.preventDefault(); guardar(); }}
      pie={<div className="ck-modal__foot-r"><Boton variante="ghost" onClick={limpiar}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={guardar}>Agregar</Boton></div>}>
      {ref && <div className="ck-field"><label className="ck-label" htmlFor="evRefEsp">Especialidad</label>
        <input id="evRefEsp" className="ck-input" list="evRefEsps" maxLength={80} autoFocus placeholder="Ej. Cardiología" value={esp} onChange={(e) => setEsp(e.target.value)} />
        <datalist id="evRefEsps">{ESPECIALIDADES_REF.map((x) => <option key={x} value={x} />)}</datalist></div>}
      <div className="ck-field"><label className="ck-label" htmlFor="evHzTxt">{ref ? 'Motivo del referimiento' : 'Hallazgo'}</label>
        <textarea id="evHzTxt" className="ck-textarea" rows={3} maxLength={300} autoFocus={!ref} value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder={ref ? 'Ej. Evaluar cifras tensionales elevadas y riesgo cardiovascular.' : 'Ej. Soplo sistólico grado II/VI en foco mitral.'} /></div>
      {!ref && <div className="ck-field"><span className="ck-label">Severidad</span>
        <Alternar etiqueta="Severidad" valor={sev} onCambiar={(x) => setSev(x as SeveridadEval)} opciones={SEVERIDADES_EVAL.map(([k, l]) => ({ valor: k, etiqueta: l }))} /></div>}
    </Modal>
  );
}

/** Resumen de todos los hallazgos y referidos (en «Conclusión y declaración»), con un toque se va a su sección. */
export function ResumenHallazgos({ f }: { f: Fe }) {
  const { hallazgos: h, referidos: r } = f.ex;
  if (!h.length && !r.length) return null;
  const ir = (s: string) => document.getElementById(`sec-${s}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="ev-hzres"><h3 className="ev-sub__t"><Icono n="list-checks" /> Hallazgos y referidos de esta evaluación</h3>
      <ul className="ev-hz__l">
        {h.map((x, i) => <li key={`h${i}`} className={`ev-hz__i is-${x.severidad}`}><span className={`ck-tag ck-tag--${SEV[x.severidad][1]}`}>{SEV[x.severidad][0]}</span>
          <span className="ev-hz__t">{x.texto}</span><button type="button" className="ev-hz__sec" onClick={() => ir(x.seccion)}>{TITULO[x.seccion]}</button></li>)}
        {r.map((x, i) => <li key={`r${i}`} className="ev-hz__i is-ref"><span className="ck-tag ck-tag--info"><Icono n="send" /> Referido</span>
          <span className="ev-hz__t"><b>{x.especialidad}</b>{x.motivo ? ` · ${x.motivo}` : ''}</span><button type="button" className="ev-hz__sec" onClick={() => ir(x.seccion)}>{TITULO[x.seccion]}</button></li>)}
      </ul>
    </div>
  );
}
