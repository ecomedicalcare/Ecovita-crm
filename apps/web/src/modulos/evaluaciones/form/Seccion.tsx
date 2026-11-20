import { useState, type ReactNode } from 'react';
import { SECCIONES_EVAL, SECCIONES_HALLAZGO } from '@ecovita/shared';
import { BotonIcono, Icono } from '@/kit';
import { Historial } from './Historial';
import { estadoSec } from './avance';
import { Hallazgos, type Sugerencia } from './Hallazgos';
import type { Fe } from './useFormEval';

/**
 * Una sección del formulario (titSec del CRM): número, ícono, título, estado de avance y herramientas a la derecha.
 * Las secciones clínicas terminan con sus hallazgos y referidos (con las sugerencias que pase cada una).
 */
const NUM = Object.fromEntries(SECCIONES_EVAL.map(([id], i) => [id, i]));

const CON_HZ: readonly string[] = SECCIONES_HALLAZGO;

export function Seccion({ id, f, extra, sugerencias, children }: { id: string; f: Fe; extra?: ReactNode; sugerencias?: Sugerencia[]; children: ReactNode }) {
  const i = NUM[id] ?? 0, [, titulo, ico] = SECCIONES_EVAL[i]!;
  const [cls, txt] = estadoSec(f.prog.sec[id], id);
  const [hist, setHist] = useState(false);
  return (
    <section className="ck-card ev-sec" id={`sec-${id}`} data-sec={id}>
      <header className="ev-sec__head">
        <span className="ev-sec__num">{i + 1}</span>
        <span className="ev-sec__ico"><Icono n={ico} /></span>
        <h2 className="ev-sec__t">{titulo}</h2>
        <span className={`ev-sec__state ${cls}`}>{txt}</span>
        {(extra || (f.evalId > 0 && id !== 'datos')) && <div className="ev-sec__tools">{extra}
          {f.evalId > 0 && id !== 'datos' && <BotonIcono icono="history" etiqueta="Historial de esta sección" onClick={() => setHist(true)} />}</div>}
        {hist && <Historial id={f.evalId} sec={id} cerrar={() => setHist(false)} />}
      </header>
      {children}
      {CON_HZ.includes(id) && <Hallazgos f={f} sec={id} sugerencias={sugerencias} />}
    </section>
  );
}

/** Campo de texto ligado a una columna. */
export function Texto({ f, c, label, ph, max = 255, area, rows = 2, tipo = 'text' }: { f: Fe; c: string; label: string; ph?: string; max?: number; area?: boolean; rows?: number; tipo?: string }) {
  const id = `ev_${c}`;
  return (
    <div className="ck-field">
      <label className="ck-label" htmlFor={id}>{label}</label>
      {area ? <textarea id={id} className="ck-textarea ev-ta" rows={rows} maxLength={max} placeholder={ph} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} />
        : <input id={id} className="ck-input" type={tipo} maxLength={max} placeholder={ph} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} />}
    </div>
  );
}
