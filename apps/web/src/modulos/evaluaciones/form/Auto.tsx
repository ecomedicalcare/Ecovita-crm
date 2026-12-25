import { SECCIONES_EVAL, SEVERIDADES_EVAL, claveHallazgo, type HallazgoAuto, type SeveridadEval } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import type { Fe } from './useFormEval';

/**
 * Hallazgos automáticos (evaluacion-2c): el motor de shared/evaluacion-motor.ts lee la evaluación en vivo y cada hallazgo
 * queda «sugerido» hasta que el médico lo confirma o lo descarta (la decisión se guarda como traza en `decisiones`).
 */
const SEV = Object.fromEntries(SEVERIDADES_EVAL.map(([k, l, t]) => [k, [l, t]])) as Record<SeveridadEval, [string, string]>;
export const TITULO_SEC = Object.fromEntries(SECCIONES_EVAL.map(([id, t]) => [id, t]));

export function decidir(f: Fe, clave: string, d: 'confirmado' | 'descartado' | null) {
  const n = { ...f.ex.decisiones };
  if (d) n[clave] = d; else delete n[clave];
  f.ponerEx('decisiones', n);
}

/** Una fila de hallazgo automático: severidad, texto, CIE-10 y Confirmar / Descartar (o deshacer la decisión). */
export function FilaAuto({ f, h, irSeccion }: { f: Fe; h: HallazgoAuto; irSeccion?: boolean }) {
  const k = claveHallazgo(h), d = f.ex.decisiones[k];
  const ir = () => document.getElementById(`sec-${h.seccion}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <li className={`ev-hz__i is-${h.severidad} ev-auto${d ? ` is-${d}` : ''}`}>
      <span className={`ck-tag ck-tag--${SEV[h.severidad][1]}`}>{SEV[h.severidad][0]}</span>
      <span className="ev-hz__t">{h.alerta && <Icono n="siren" />} {h.texto}
        {h.cie10 && <span className="ck-code ev-auto__cie">{h.cie10}</span>}
        <small className="ev-auto__ori">{d === 'confirmado' ? 'Confirmado por el médico' : d === 'descartado' ? 'Descartado por el médico' : 'Detectado automáticamente · sin verificar'}</small></span>
      {irSeccion && <button type="button" className="ev-hz__sec" onClick={ir}>{TITULO_SEC[h.seccion]}</button>}
      {!f.ro && (d ? <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => decidir(f, k, null)}>Deshacer</Boton> : <span className="ev-auto__acts">
        <Boton variante="soft" tamano="sm" icono="check" onClick={() => decidir(f, k, 'confirmado')}>Confirmar</Boton>
        <Boton variante="ghost" tamano="sm" icono="x" onClick={() => decidir(f, k, 'descartado')}>Descartar</Boton></span>)}
    </li>
  );
}

/** Evaluación firmada: los hallazgos automáticos tal como quedaron guardados al firmar. */
export function ResumenAuto({ f }: { f: Fe }) {
  const l = f.ex.hallazgos.filter((h) => h.origen === 'auto');
  if (!l.length) return <p className="ev-help"><Icono n="circle-check" /> Al firmar no había hallazgos automáticos vigentes.</p>;
  return <ul className="ev-hz__l">{l.map((h, i) => <li key={i} className={`ev-hz__i is-${h.severidad}`}><span className={`ck-tag ck-tag--${SEV[h.severidad][1]}`}>{SEV[h.severidad][0]}</span>
    <span className="ev-hz__t">{h.texto}<small className="ev-auto__ori"> · automático, confirmado al firmar</small></span><span className="ev-hz__sec">{TITULO_SEC[h.seccion]}</span></li>)}</ul>;
}
