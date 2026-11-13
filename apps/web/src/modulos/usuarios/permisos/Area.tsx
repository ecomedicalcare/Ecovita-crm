import { memo } from 'react';
import { Icono } from '@/kit';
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

/** Interruptor .ck-switch que también muestra «a medias» (indeterminate). */
function Sw({ on, medio, etiqueta, onCambiar }: { on: boolean; medio?: boolean; etiqueta: string; onCambiar: (si: boolean) => void }) {
  return (
    <span className="ck-switch" title={etiqueta}>
      <input type="checkbox" aria-label={etiqueta} checked={on} ref={(el) => void (el && (el.indeterminate = !!medio))} onChange={(e) => onCambiar(e.target.checked)} />
      <span className="ck-switch__track" />
    </span>
  );
}

const coincide = (q: string, ...t: (string | null)[]) => !q || t.join(' ').toLowerCase().includes(q);

function Modulo({ m, v, ini, q, area, onPoner }: { m: ModuloPerm; v: Valores; ini: Valores; q: string; area: string; onPoner: Props['onPoner'] }) {
  const vis = m.p.filter((p) => coincide(q, p.l, p.d, m.l, area));
  if (!vis.length) return null;
  const n = encendidos(v, m.p.map((p) => p.k));
  return (
    <section className={`eco-gu-pmod${n ? '' : ' is-off'}`} style={{ ['--mc' as string]: m.c }}>
      <header className="eco-gu-pmod__head">
        <span className="eco-gu-pmod__ico"><Icono n={m.ico} /></span>
        <div className="eco-gu-pmod__t">
          <b>{m.l}</b>
          <small>{n === 0 ? 'Sin acceso' : `${n} de ${m.p.length}`}</small>
        </div>
        <Sw on={n === m.p.length} medio={n > 0 && n < m.p.length} etiqueta={`Todo ${m.l}`} onCambiar={(si) => onPoner(m.p.map((p) => p.k), si)} />
      </header>
      <ul className="eco-gu-pmod__list">
        {vis.map((p) => (
          <li key={p.k} className={`${v[p.k] ? 'is-on' : ''}${!!v[p.k] !== !!ini[p.k] ? ' is-cambio' : ''}`}>
            <label className="eco-gu-pitem">
              <span className="eco-gu-pitem__t">
                <b>{p.l}</b>
                {p.d && <small>{p.d}</small>}
                {p.r && <em><Icono n="corner-down-right" /> requiere «{ETIQUETA[p.r] ?? p.r}»</em>}
              </span>
              <Sw on={!!v[p.k]} etiqueta={p.l} onCambiar={(si) => onPoner([p.k], si)} />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * El contenido de un área (una pestaña del editor): una cabecera plana (sin caja) con ícono, nombre, avance y «toda el
 * área», y debajo las tarjetas de sus módulos. Es el único nivel de contenedores: área → tarjetas, nada más.
 */
export const Area = memo(function Area({ a, v, ini, q, onPoner, titulo }: Omit<Props, 'i' | 'plegada' | 'onPlegar'> & { titulo?: boolean }) {
  const ks = clavesDe(a.mods);
  const n = encendidos(v, ks);
  const c = ks.filter((k) => !!v[k] !== !!ini[k]).length;
  const pc = a.n ? Math.round((n * 100) / a.n) : 0;
  const hay = a.mods.some((m) => m.p.some((p) => coincide(q, p.l, p.d, m.l, a.l)));
  if (!hay) return null;
  return (
    <section className={`eco-gu-area${n === 0 ? ' is-off' : ''}${titulo ? ' is-resultado' : ''}`} style={{ ['--ac' as string]: a.c }} aria-label={a.l}>
      <header className="eco-gu-area__head">
        <span className="eco-gu-area__ico"><Icono n={a.ico} /></span>
        <div className="eco-gu-area__t">
          <b>{a.l}</b>
          <small>{a.d} · {a.mods.length} módulo{a.mods.length > 1 ? 's' : ''}, {a.n} permiso{a.n > 1 ? 's' : ''}</small>
        </div>
        <div className="eco-gu-area__avance">
          <span className="eco-gu-area__n"><b>{n}</b>/{a.n}{c > 0 && <em>{c} sin guardar</em>}</span>
          <span className="eco-gu-area__bar"><i style={{ width: `${pc}%` }} /></span>
        </div>
        <Sw on={n === a.n} medio={n > 0 && n < a.n} etiqueta={`Toda el área ${a.l}`} onCambiar={(si) => onPoner(ks, si)} />
      </header>
      <div className="eco-gu-perm__grid">
        {a.mods.map((m) => <Modulo key={m.m} m={m} v={v} ini={ini} q={q} area={a.l} onPoner={onPoner} />)}
      </div>
    </section>
  );
});
