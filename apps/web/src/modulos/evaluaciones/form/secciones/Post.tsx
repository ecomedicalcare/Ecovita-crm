import { useState } from 'react';
import { generarPost, type HallazgoAuto, type PostEval } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, toast } from '@/kit';
import type { Fe } from '../useFormEval';

/**
 * Post-evaluación (evaluacion-2c, paso 13 del flujo de Carlos): recomendaciones, alertas críticas y estudios
 * complementarios. «Generar automáticamente» los arma desde los hallazgos vigentes y los del médico; suma a lo que ya
 * hay (nunca borra lo escrito a mano) y cada punto se puede quitar o escribir.
 */
const LISTAS: [keyof PostEval, string, string, string, number][] = [
  ['recomendaciones', 'Recomendaciones', 'list-checks', 'Ej. Uso de protección auditiva en áreas de ruido.', 300],
  ['alertas', 'Alertas críticas', 'siren', 'Ej. Cifras tensionales en rango de crisis: valoración inmediata.', 300],
  ['estudios', 'Estudios complementarios', 'flask-conical', 'Ej. Electrocardiograma', 200],
];

export function Post({ f, vigentes }: { f: Fe; vigentes: HallazgoAuto[] }) {
  const p = f.ex.post;
  const generar = () => {
    const n = generarPost(vigentes, f.ex.hallazgos, p);
    const nuevos = (Object.keys(n) as (keyof PostEval)[]).reduce((s, k) => s + n[k].length - p[k].length, 0);
    f.ponerEx('post', n);
    toast(nuevos ? 'ok' : 'info', nuevos ? `Se agregaron ${nuevos} punto(s) a la post-evaluación.` : 'No hay nada nuevo que agregar con los hallazgos actuales.');
  };
  return (
    <div className="ev-post">
      <div className="ev-post__cab">
        <h3 className="ev-sub__t"><Icono n="clipboard-list" /> Post-evaluación</h3>
        {!f.ro && <Boton variante="soft" tamano="sm" icono="wand-sparkles" onClick={generar}>Generar automáticamente</Boton>}
      </div>
      <div className="ev-post__grid">
        {LISTAS.map(([k, t, ico, ph, max]) => <Lista key={k} f={f} k={k} titulo={t} ico={ico} ph={ph} max={max} />)}
      </div>
    </div>
  );
}

function Lista({ f, k, titulo, ico, ph, max }: { f: Fe; k: keyof PostEval; titulo: string; ico: string; ph: string; max: number }) {
  const [txt, setTxt] = useState('');
  const l = f.ex.post[k];
  const poner = (x: string[]) => f.ponerEx('post', { ...f.ex.post, [k]: x });
  const agregar = () => { const x = txt.trim(); if (!x) return; if (!l.includes(x)) poner([...l, x]); setTxt(''); };
  return (
    <div className={`ev-post__l ev-post__l--${k}`}>
      <span className="ev-post__t"><Icono n={ico} /> {titulo} {l.length > 0 && <b>{l.length}</b>}</span>
      {l.length ? <ul>{l.map((x, i) => <li key={`${i}${x}`}><span>{x}</span>
        {!f.ro && <BotonIcono icono="x" etiqueta="Quitar" onClick={() => poner(l.filter((_, j) => j !== i))} />}</li>)}</ul>
        : <p className="ev-help ev-help--sm">{f.ro ? 'Sin registros.' : 'Vacío: escribe uno o usa «Generar automáticamente».'}</p>}
      {!f.ro && <form className="ev-post__add" onSubmit={(e) => { e.preventDefault(); agregar(); }}>
        <input className="ck-input" maxLength={max} placeholder={ph} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label={`Agregar a ${titulo}`} />
        <BotonIcono icono="plus" etiqueta="Agregar" type="submit" disabled={!txt.trim()} />
      </form>}
    </div>
  );
}
