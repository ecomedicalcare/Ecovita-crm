import { SEVERIDADES_EVAL, claveHallazgo, type HallazgoAuto, type SeveridadEval } from '@ecovita/shared';
import { Boton, Codigo, Icono } from '@/kit';
import type { Tono } from '@/components/ecognia/tonos';
import { APOYO } from '../clases';
import { LISTA, TONO } from './clases';
import { FilaHallazgo } from './FilaHallazgo';
import { TITULO_SEC, irSeccion } from './navegar';
import type { Fe } from './useFormEval';

/**
 * Hallazgos automáticos (evaluacion-2c): el motor de shared/evaluacion-motor.ts lee la evaluación en vivo y cada hallazgo
 * queda «sugerido» hasta que el médico lo confirma o lo descarta (la decisión se guarda como traza en `decisiones`).
 */
export const SEV = Object.fromEntries(SEVERIDADES_EVAL.map(([k, l, t]) => [k, [l, TONO[t]]])) as Record<SeveridadEval, [string, Tono]>;

export function decidir(f: Fe, clave: string, d: 'confirmado' | 'descartado' | null) {
  const n = { ...f.ex.decisiones };
  if (d) n[clave] = d; else delete n[clave];
  f.ponerEx('decisiones', n);
}

/** Lleva a la sección de donde salió el hallazgo. */
export const IrASeccion = ({ sec }: { sec: string }) => <Boton variante="ghost" tamano="sm" icono="corner-down-right" title="Ir a la sección" onClick={() => irSeccion(sec)}>{TITULO_SEC[sec]}</Boton>;

/** Una fila de hallazgo automático: severidad, texto, CIE-10 y Confirmar / Descartar (o deshacer la decisión). */
export function FilaAuto({ f, h, conSeccion }: { f: Fe; h: HallazgoAuto; conSeccion?: boolean }) {
  const k = claveHallazgo(h), d = f.ex.decisiones[k];
  return (
    <FilaHallazgo tono={SEV[h.severidad][1]} insignia={SEV[h.severidad][0]} icono={h.alerta ? 'siren' : undefined} apagada={d === 'descartado'}
      nota={d === 'confirmado' ? 'Confirmado por el médico' : d === 'descartado' ? 'Descartado por el médico' : 'Detectado automáticamente · sin verificar'}
      acciones={(conSeccion || !f.ro) && <>
        {conSeccion && <IrASeccion sec={h.seccion} />}
        {!f.ro && (d ? <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => decidir(f, k, null)}>Deshacer</Boton> : <span className="flex flex-wrap items-center gap-2">
          <Boton variante="soft" tamano="sm" icono="check" onClick={() => decidir(f, k, 'confirmado')}>Confirmar</Boton>
          <Boton variante="ghost" tamano="sm" icono="x" onClick={() => decidir(f, k, 'descartado')}>Descartar</Boton></span>)}</>}>
      {h.texto} {h.cie10 && <Codigo>{h.cie10}</Codigo>}
    </FilaHallazgo>
  );
}

/** Evaluación firmada: los hallazgos automáticos tal como quedaron guardados al firmar. */
export function ResumenAuto({ f }: { f: Fe }) {
  const l = f.ex.hallazgos.filter((h) => h.origen === 'auto');
  if (!l.length) return <p className={APOYO}><Icono n="circle-check" /> Al firmar no había hallazgos automáticos vigentes.</p>;
  return <ul className={LISTA}>{l.map((h, i) => <FilaHallazgo key={i} tono={SEV[h.severidad][1]} insignia={SEV[h.severidad][0]} nota={`${TITULO_SEC[h.seccion]} · automático, vigente al firmar`}>{h.texto}</FilaHallazgo>)}</ul>;
}
