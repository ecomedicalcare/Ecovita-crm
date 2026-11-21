import { PRIORIDADES_PACS, PRIORIDAD_PACS, VIGENCIAS_IMAGENES_PACS } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import type { FormNuevo, Poner } from './estado';

/** 3 · Prioridad y notas: prioridad en segmentos (urgente y STAT marcan «urgente»), notas del técnico y vigencia de las imágenes. */
export function PasoPrioridad({ f, poner }: { f: FormNuevo; poner: Poner }) {
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><span className="px-num">3</span> Prioridad y notas</h2>
      <span className="ck-label">Prioridad</span>
      <div className="px-seg" role="radiogroup" aria-label="Prioridad">
        {PRIORIDADES_PACS.map((v) => { const x = PRIORIDAD_PACS[v], on = f.prioridad === v; return (
          <button key={v} type="button" role="radio" aria-checked={on} className={on ? 'is-on' : ''} style={{ ['--k' as string]: x.color }}
            onClick={() => poner({ prioridad: v, urgente: v !== 'normal' ? true : f.urgente })}><Icono n={x.ico} /> {x.l}</button>); })}
      </div>
      <div className={`px-urg${f.urgente ? ' is-on' : ''}`}>
        <Interruptor checked={f.urgente} disabled={f.prioridad !== 'normal'} onChange={(e) => poner({ urgente: e.target.checked })}
          etiqueta={<span>Marcar como <b>URGENTE</b> (aparece primero en la lista y avisa por correo a la administración)</span>} />
      </div>
      <div className="ck-grid px-grid">
        <label className="ck-field ck-span-2"><span className="ck-label">Notas del técnico</span>
          <textarea className="ck-textarea" rows={2} placeholder="Preparación del paciente, observaciones técnicas previas…" value={f.notas} onChange={(e) => poner({ notas: e.target.value })} /></label>
        <div className="ck-field ck-span-2"><span className="ck-label">Vigencia de las imágenes</span>
          <div className="px-chips" role="radiogroup" aria-label="Vigencia de las imágenes">
            {VIGENCIAS_IMAGENES_PACS.map((o) => <button key={o.l} type="button" role="radio" aria-checked={f.vigencia === o.v} className={`px-chip${f.vigencia === o.v ? ' is-on' : ''}`}
              onClick={() => poner({ vigencia: o.v })}>{o.l}</button>)}
          </div>
          <span className="ck-hint"><Icono n="info" /> Al vencer, las imágenes se eliminan automáticamente (el informe se conserva).</span></div>
      </div>
    </section>
  );
}
