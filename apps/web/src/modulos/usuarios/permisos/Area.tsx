import { memo } from 'react';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Icono, Interruptor } from '@/kit';
import { cn } from '@/lib/utils';
import { ETIQUETA, clavesDe, encendidos, type Area as TArea, type ModuloPerm, type Valores } from './catalogo';

/** Piezas del editor de permisos: el interruptor, la tarjeta de cada módulo y el contenido de un área. */
interface Props {
  a: TArea;
  i: number;
  v: Valores;
  ini: Valores;
  q: string;
  plegada: boolean;
  onPlegar: () => void;
  onPoner: (ks: string[], si: boolean) => void;
}

/** Interruptor del kit que también muestra «a medias» (indeterminate). */
function Sw({ on, medio, etiqueta, onCambiar }: { on: boolean; medio?: boolean; etiqueta: string; onCambiar: (si: boolean) => void }) {
  return <span title={etiqueta} className="flex-none"><Interruptor aria-label={etiqueta} checked={on} medio={!!medio} onChange={(e) => onCambiar(e.target.checked)} /></span>;
}

const coincide = (q: string, ...t: (string | null)[]) => !q || t.join(' ').toLowerCase().includes(q);

function Modulo({ m, v, ini, q, area, onPoner }: { m: ModuloPerm; v: Valores; ini: Valores; q: string; area: string; onPoner: Props['onPoner'] }) {
  const vis = m.p.filter((p) => coincide(q, p.l, p.d, m.l, area));
  if (!vis.length) return null;
  const n = encendidos(v, m.p.map((p) => p.k));
  return (
    <section className={cn('mb-4 break-inside-avoid overflow-hidden rounded-2xl border border-border bg-card', !n && 'border-dashed')}>
      <header className={cn('flex items-center gap-3 border-b border-border px-4 py-3', n && 'bg-muted/60')}>
        <CajaIcono icono={m.ico} color={n ? m.c : undefined} />
        <div className="min-w-0 flex-1">
          <b className="block text-sm text-foreground">{m.l}</b>
          <small className="text-xs text-muted-foreground">{n === 0 ? 'Sin acceso' : `${n} de ${m.p.length}`}</small>
        </div>
        <Sw on={n === m.p.length} medio={n > 0 && n < m.p.length} etiqueta={`Todo ${m.l}`} onCambiar={(si) => onPoner(m.p.map((p) => p.k), si)} />
      </header>
      <ul className="m-0 list-none py-1">
        {vis.map((p) => {
          const cambio = !!v[p.k] !== !!ini[p.k];
          return (
            <li key={p.k} className="relative">
              {cambio && <i aria-hidden className="absolute top-1/2 left-1.5 size-1.5 -translate-y-1/2 rounded-full bg-aviso" />}
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 pr-4 pl-4 transition-colors hover:bg-muted/60">
                <span className="min-w-0 flex-1">
                  <b className={cn('block text-sm', v[p.k] ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground')}>{p.l}{cambio && <span className="sr-only"> (sin guardar)</span>}</b>
                  {p.d && <small className="block text-xs leading-snug text-muted-foreground">{p.d}</small>}
                  {p.r && <em className="mt-0.5 inline-flex items-center gap-1 text-2xs text-muted-foreground not-italic [&_svg]:size-3"><Icono n="corner-down-right" /> requiere «{ETIQUETA[p.r] ?? p.r}»</em>}
                </span>
                <Sw on={!!v[p.k]} etiqueta={p.l} onCambiar={(si) => onPoner([p.k], si)} />
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * El contenido de un área (una pestaña del editor): una cabecera plana (sin caja) con ícono, nombre, avance y «toda el
 * área», y debajo las tarjetas de sus módulos. Es el único nivel de contenedores: área → tarjetas, nada más.
 */
export const Area = memo(function Area({ a, v, ini, q, onPoner }: Omit<Props, 'i' | 'plegada' | 'onPlegar'> & { titulo?: boolean }) {
  const ks = clavesDe(a.mods);
  const n = encendidos(v, ks);
  const c = ks.filter((k) => !!v[k] !== !!ini[k]).length;
  const pc = a.n ? Math.round((n * 100) / a.n) : 0;
  const hay = a.mods.some((m) => m.p.some((p) => coincide(q, p.l, p.d, m.l, a.l)));
  if (!hay) return null;
  return (
    <section className="grid min-w-0 gap-4 pt-1" aria-label={a.l}>
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-1 pb-4">
        <span className={cn('flex-none', n === 0 && 'opacity-70 grayscale')}><CajaIcono icono={a.ico} color={a.c} tamano="lg" /></span>
        <div className="min-w-0 flex-1 basis-56">
          <b className="block text-base text-foreground">{a.l}</b>
          <small className="mt-0.5 block text-xs text-muted-foreground">{a.d} · {a.mods.length} módulo{a.mods.length > 1 ? 's' : ''}, {a.n} permiso{a.n > 1 ? 's' : ''}</small>
        </div>
        <div className="grid min-w-20 gap-1 sm:min-w-30">
          <span className="flex items-baseline justify-end gap-1 text-xs whitespace-nowrap text-muted-foreground"><b className="text-lg text-foreground tabular-nums">{n}</b>/{a.n}{c > 0 && <em className="text-2xs font-bold text-aviso-texto not-italic">{c} sin guardar</em>}</span>
          <span className="block h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${a.l}: ${n} de ${a.n}`} aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100}>
            <i className="block h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none" style={{ width: `${pc}%` }} /></span>
        </div>
        <Sw on={n === a.n} medio={n > 0 && n < a.n} etiqueta={`Toda el área ${a.l}`} onCambiar={(si) => onPoner(ks, si)} />
      </header>
      <div className="columns-xs gap-4 max-md:columns-1">
        {a.mods.map((m) => <Modulo key={m.m} m={m} v={v} ini={ini} q={q} area={a.l} onPoner={onPoner} />)}
      </div>
    </section>
  );
});
