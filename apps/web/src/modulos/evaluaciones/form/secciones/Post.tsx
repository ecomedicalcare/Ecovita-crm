import { useState } from 'react';
import { generarPost, type HallazgoAuto, type PostEval } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Icono, toast } from '@/kit';
import { Conteo } from '@/components/ecognia/Insignias';
import { Bloque } from '../../historia/Bloque';
import { AYUDA, LISTA } from '../clases';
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
    <Bloque titulo="Post-evaluación" icono="clipboard-list" extra={!f.ro && <Boton variante="soft" tamano="sm" icono="wand-sparkles" onClick={generar}>Generar automáticamente</Boton>}>
      <div className="grid min-w-0 grid-cols-1 gap-6 @3xl:grid-cols-3">
        {LISTAS.map(([k, t, ico, ph, max]) => <Lista key={k} f={f} k={k} titulo={t} ico={ico} ph={ph} max={max} />)}
      </div>
    </Bloque>
  );
}

function Lista({ f, k, titulo, ico, ph, max }: { f: Fe; k: keyof PostEval; titulo: string; ico: string; ph: string; max: number }) {
  const [txt, setTxt] = useState('');
  const l = f.ex.post[k];
  const poner = (x: string[]) => f.ponerEx('post', { ...f.ex.post, [k]: x });
  const agregar = () => { const x = txt.trim(); if (!x) return; if (!l.includes(x)) poner([...l, x]); setTxt(''); };
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2">
      <h4 className="m-0 flex min-h-6 min-w-0 flex-wrap items-center gap-2 text-sm font-medium [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ico} /> {titulo} {l.length > 0 && <Conteo>{l.length}</Conteo>}</h4>
      {l.length ? <ul className={LISTA}>{l.map((x, i) => <li key={`${i}${x}`} className="flex min-w-0 items-center gap-2 rounded-md bg-muted p-2 text-sm"><span className="min-w-0 flex-1 break-words">{x}</span>
        {!f.ro && <BotonIcono icono="x" etiqueta={`Quitar: ${x}`} onClick={() => poner(l.filter((_, j) => j !== i))} />}</li>)}</ul>
        : <p className={AYUDA}>{f.ro ? 'Sin registros.' : 'Vacío: escribe uno o usa «Generar automáticamente».'}</p>}
      {!f.ro && <form className="flex min-w-0 items-start gap-2" onSubmit={(e) => { e.preventDefault(); agregar(); }}>
        <Campo className="min-w-0 flex-1" maxLength={max} placeholder={ph} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label={`Agregar a ${titulo}`} />
        <BotonIcono icono="plus" etiqueta="Agregar" type="submit" disabled={!txt.trim()} />
      </form>}
    </div>
  );
}
