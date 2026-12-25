import { Icono } from '@/kit';
import type { Collage } from '../useCollage';
import { alinear, caja, distribuir, igualar, orden } from './calc';
import type { Libre } from './useLibre';
import { cn } from '@/lib/utils';
import { AYUDA, BARRA, BOTON, BOTON_ON } from '../clases';

const SEP = 'mx-0.5 my-1 w-px self-stretch bg-border';
/** Ícono girado o volteado de los botones de voltear y rotar. */
const GIRA: Record<string, string> = { h: '-scale-x-100', v: '-scale-y-100', r: 'rotate-90' };

/**
 * Barra del Layout libre: deshacer / rehacer, cuadrícula, alinear (con una imagen respecto a la
 * hoja, con varias entre ellas), distribuir (3 o más), igualar tamaño, traer al frente / enviar atrás, proporción libre,
 * posición y tamaño en mm de la elegida y «Restablecer automático» (vuelve al estilo de antes).
 */
const leer = (s: string) => Number.parseFloat(s.replace(',', '.'));
export function BarraLibre({ c, L }: { c: Collage; L: Libre }) {
  const n = L.sel.length, una = n === 1 ? L.l.find((x) => x.id === L.sel[0]) : null, k = una ? caja(una, L.hoja) : null;
  const B = ({ ico, t, fn, off, on, gira }: { ico: string; t: string; fn: () => void; off?: boolean; on?: boolean; gira?: 'h' | 'v' | 'r' }) =>
    <button type="button" className={cn(BOTON, on && BOTON_ON)} title={t} aria-label={t} aria-pressed={on} disabled={off} onClick={fn}><Icono n={ico} className={gira ? GIRA[gira] : ''} /></button>;
  const ponerMm = (campo: 'x' | 'y' | 'w' | 'h', v: string) => {
    const f = leer(v); if (!una || !Number.isFinite(f)) return;
    const val = campo === 'x' || campo === 'w' ? f / L.mm.W : f / L.mm.H;
    L.aplicar((l) => l.map((x) => { if (x.id !== una.id) return x; const b = caja(x, L.hoja);
      if (campo === 'w' && !x.libre) return { ...x, ...b, w: Math.max(0.03, val) };
      if (campo === 'h' && !x.libre) { const w = (val * L.hoja.H * c.ar(x.id)) / L.hoja.W; return { ...x, ...b, w: Math.max(0.03, w) }; }
      return { ...x, ...b, [campo]: campo === 'w' || campo === 'h' ? Math.max(0.03, val) : val }; }));
  };
  const Num = ({ campo, l, v }: { campo: 'x' | 'y' | 'w' | 'h'; l: string; v: number }) =>
    <label className="inline-flex items-center gap-1 [&_.ck-input]:min-h-8 [&_.ck-input]:w-18 [&_.ck-input]:px-1.5 [&_.ck-input]:py-0.5 [&_.ck-input]:text-right [&_.ck-input]:text-xs [&_.ck-input]:tabular-nums"><span>{l}</span><input key={`${una?.id}-${campo}-${v.toFixed(2)}`} className="ck-input" inputMode="decimal" defaultValue={v.toFixed(1)} aria-label={`${l} en mm`}
      onBlur={(e) => ponerMm(campo, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ponerMm(campo, (e.target as HTMLInputElement).value); }} /></label>;
  return (
    <div className={BARRA} role="toolbar" aria-label="Layout libre">
      <B ico="undo-2" t="Deshacer (Ctrl+Z)" fn={L.deshacer} off={!L.puedeDeshacer} /><B ico="redo-2" t="Rehacer (Ctrl+Mayús+Z)" fn={L.rehacer} off={!L.puedeRehacer} />
      <B ico="grid-3x3" t="Cuadrícula (G)" on={L.cuadricula} fn={() => L.setCuadricula(!L.cuadricula)} />
      <span className={SEP} />
      <B ico="align-start-vertical" t={n > 1 ? 'Alinear a la izquierda' : 'Llevar al borde izquierdo'} off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'izq', L.hoja))} />
      <B ico="align-center-vertical" t="Centrar en horizontal" off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'cx', L.hoja))} />
      <B ico="align-start-vertical" gira="h" t={n > 1 ? 'Alinear a la derecha' : 'Llevar al borde derecho'} off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'der', L.hoja))} />
      <B ico="align-start-horizontal" t="Alinear arriba" off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'arr', L.hoja))} />
      <B ico="align-center-vertical" gira="r" t="Centrar en vertical" off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'cy', L.hoja))} />
      <B ico="align-start-horizontal" gira="v" t="Alinear abajo" off={!n} fn={() => L.aplicar((l) => alinear(l, L.sel, 'aba', L.hoja))} />
      <B ico="align-horizontal-distribute-center" t="Distribuir en horizontal (3 o más)" off={n < 3} fn={() => L.aplicar((l) => distribuir(l, L.sel, 'x', L.hoja))} />
      <B ico="align-horizontal-distribute-center" gira="r" t="Distribuir en vertical (3 o más)" off={n < 3} fn={() => L.aplicar((l) => distribuir(l, L.sel, 'y', L.hoja))} />
      <B ico="scaling" t="Igualar el tamaño a la primera elegida" off={n < 2} fn={() => L.aplicar((l) => igualar(l, L.sel, L.hoja))} />
      <span className={SEP} />
      <B ico="bring-to-front" t="Traer al frente" off={!n} fn={() => L.aplicar((l) => orden(l, L.sel, true))} />
      <B ico="send-to-back" t="Enviar atrás" off={!n} fn={() => L.aplicar((l) => orden(l, L.sel, false))} />
      <B ico="crop" t="Proporción libre (recorta, nunca estira)" off={!una} on={!!una?.libre} fn={() => una && L.aplicar((l) => l.map((x) => (x.id === una.id ? { ...x, ...caja(x, L.hoja), libre: !x.libre } : x)))} />
      <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm ml-auto" onClick={() => { L.setSel([]); c.salirLibre(); }} title="Vuelve al estilo que tenía antes"><Icono n="wand-sparkles" /> Restablecer automático</button>
      {k && <div className="flex basis-full flex-wrap items-center gap-1.5 text-2xs text-muted-foreground"><Num campo="x" l="X" v={k.x * L.mm.W} /><Num campo="y" l="Y" v={k.y * L.mm.H} /><Num campo="w" l="Ancho" v={k.w * L.mm.W} /><Num campo="h" l="Alto" v={k.h * L.mm.H} /><small>mm</small></div>}
      <small className={AYUDA}>{n ? `${n} ${n === 1 ? 'elegida' : 'elegidas'} · Mayús + clic suma · flechas 1 % (Mayús 5 %) · Supr la quita` : 'Toca una imagen para moverla o cambiar su tamaño · Mayús + clic para elegir varias'}</small>
    </div>
  );
}
