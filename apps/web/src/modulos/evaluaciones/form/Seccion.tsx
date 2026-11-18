import type { ReactNode } from 'react';
import { SECCIONES_EVAL } from '@ecovita/shared';
import { Icono } from '@/kit';
import { estadoSec } from './avance';
import type { Fe } from './useFormEval';

/** Una sección del formulario (titSec del CRM): número, ícono, título, estado de avance y herramientas a la derecha. */
const NUM = Object.fromEntries(SECCIONES_EVAL.map(([id], i) => [id, i]));

export function Seccion({ id, f, extra, children }: { id: string; f: Fe; extra?: ReactNode; children: ReactNode }) {
  const i = NUM[id] ?? 0, [, titulo, ico] = SECCIONES_EVAL[i]!;
  const [cls, txt] = estadoSec(f.prog.sec[id], id);
  return (
    <section className="ck-card ev-sec" id={`sec-${id}`} data-sec={id}>
      <header className="ev-sec__head">
        <span className="ev-sec__num">{i + 1}</span>
        <span className="ev-sec__ico"><Icono n={ico} /></span>
        <h2 className="ev-sec__t">{titulo}</h2>
        <span className={`ev-sec__state ${cls}`}>{txt}</span>
        {extra && <div className="ev-sec__tools">{extra}</div>}
      </header>
      {children}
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
