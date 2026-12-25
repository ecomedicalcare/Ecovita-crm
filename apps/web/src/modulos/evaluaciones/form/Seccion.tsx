import { useState, type ReactNode } from 'react';
import { SECCIONES_EVAL, SECCIONES_HALLAZGO } from '@ecovita/shared';
import { BotonIcono, Campo, CampoArea, Icono, Tarjeta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { Historial } from './Historial';
import { estadoSec, type EstadoSec } from './avance';
import { AREA } from './clases';
import { Hallazgos, type Sugerencia } from './Hallazgos';
import type { Fe } from './useFormEval';

/**
 * Una sección del formulario: número, título, estado de avance y herramientas a la derecha. Las secciones clínicas terminan
 * con sus hallazgos y referidos (con las sugerencias que pase cada una).
 */
const NUM = Object.fromEntries(SECCIONES_EVAL.map(([id], i) => [id, i]));
const CON_HZ: readonly string[] = SECCIONES_HALLAZGO;
const ESTADO: Record<EstadoSec, Tono> = { ok: 'ok', medio: 'aviso', vacio: 'neutro', na: 'neutro' };

export function Seccion({ id, f, extra, sugerencias, children }: { id: string; f: Fe; extra?: ReactNode; sugerencias?: Sugerencia[]; children: ReactNode }) {
  const i = NUM[id] ?? 0, [, titulo, ico] = SECCIONES_EVAL[i]!;
  const [est, txt] = estadoSec(f.prog.sec[id], id);
  const [hist, setHist] = useState(false);
  const conHist = f.evalId > 0 && id !== 'datos';
  return (
    <Tarjeta id={`sec-${id}`} data-sec={id} aria-labelledby={`sec-${id}-t`} clase="@container scroll-mt-36 xl:scroll-mt-24">
      <header className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 id={`sec-${id}-t`} className="m-0 flex min-w-0 flex-1 basis-56 items-center gap-2 text-base font-semibold [&>svg]:size-5 [&>svg]:flex-none [&>svg]:text-muted-foreground">
          <Icono n={ico} /><span className="min-w-0 break-words"><span className="text-muted-foreground tabular-nums">{i + 1}.</span> {titulo}</span></h2>
        <Insignia tono={ESTADO[est]}>{txt}</Insignia>
        {(extra || conHist) && <div className="flex min-w-0 flex-wrap items-center gap-2">{extra}
          {conHist && <BotonIcono icono="history" etiqueta="Historial de esta sección" onClick={() => setHist(true)} />}</div>}
        {hist && <Historial id={f.evalId} sec={id} cerrar={() => setHist(false)} />}
      </header>
      {children}
      {CON_HZ.includes(id) && <Hallazgos f={f} sec={id} sugerencias={sugerencias} />}
    </Tarjeta>
  );
}

/** Campo de texto ligado a una columna. En solo lectura no se ve el ejemplo: parecería un dato escrito. */
export function Texto({ f, c, label, ph, max = 255, area, rows = 2, tipo = 'text' }: { f: Fe; c: string; label: string; ph?: string; max?: number; area?: boolean; rows?: number; tipo?: string }) {
  const comun = { id: `ev_${c}`, etiqueta: label, maxLength: max, placeholder: f.ro ? undefined : ph, value: f.txt(c), readOnly: f.ro };
  return area
    ? <CampoArea {...comun} rows={rows} contador="cerca" claseEntrada={AREA} onChange={(e) => f.poner({ [c]: e.target.value })} />
    : <Campo {...comun} type={tipo} onChange={(e) => f.poner({ [c]: e.target.value })} />;
}
