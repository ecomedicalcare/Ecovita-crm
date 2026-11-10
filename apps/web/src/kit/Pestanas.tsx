import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { REDUCIDO } from './formato';
import { Icono } from './Icono';
import { useScrollHint } from './useScrollHint';

/**
 * Pestañas con píldora elástica = CK.Tabs(nav) del CRM (.ck-tabs-wrap > nav.ck-tabs > .ck-tabs__ind + .ck-tab).
 * La píldora se estira 560 ms entre la pestaña vieja y la nueva; cada pestaña tiene su color (--tc);
 * teclado ←/→/Inicio/Fin; contador (.ck-tab__n) y punto de aviso (.ck-tab__dot) opcionales.
 * Para el efecto líquido con gotas (Pacientes, Agenda…) usar <PestanasGoo>.
 */
export interface Pestana {
  valor: string;
  etiqueta: string;
  icono?: string;
  color?: string;
  contador?: number;
  aviso?: boolean;
}

interface Props {
  pestanas: Pestana[];
  activa: string;
  onCambiar: (valor: string) => void;
  /** Sin píldora animada (.is-plain). */
  simple?: boolean;
  etiqueta?: string;
}

export function Pestanas({ pestanas, activa, onCambiar, simple, etiqueta }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const actual = useRef({ l: 0, w: 0 });
  const listo = useRef(false);
  const pista = useScrollHint(nav, wrap);

  const colocar = useCallback(
    (anima: boolean) => {
      const n = nav.current;
      const i = ind.current;
      const btn = n?.querySelector<HTMLElement>('.ck-tab.is-active');
      if (!n || !btn || !btn.offsetWidth || !i) return;
      const b = { l: btn.offsetLeft, w: btn.offsetWidth };
      n.style.setProperty('--tc-act', getComputedStyle(btn).getPropertyValue('--tc') || '');
      if (anima && !REDUCIDO && i.animate && !simple) {
        const a = actual.current;
        const izq = Math.min(a.l, b.l);
        const der = Math.max(a.l + a.w, b.l + b.w);
        i.style.left = `${b.l}px`;
        i.style.width = `${b.w}px`;
        i.animate(
          [
            { left: `${a.l}px`, width: `${a.w}px`, easing: 'cubic-bezier(.4,0,.2,1)' },
            { left: `${izq}px`, width: `${der - izq + 6}px`, offset: 0.4, easing: 'cubic-bezier(.34,1.45,.64,1)' },
            { left: `${b.l}px`, width: `${b.w}px` },
          ],
          { duration: 560 },
        );
      } else {
        i.style.left = `${b.l}px`;
        i.style.width = `${b.w}px`;
      }
      actual.current = b;
      n.classList.add('is-ready');
      pista.current?.revelar(btn);
    },
    [simple, pista],
  );

  // Cambio de pestaña activa: anima (salvo la primera vez)
  useLayoutEffect(() => {
    colocar(listo.current);
    listo.current = true;
  }, [activa, colocar]);

  // Re-medir al cambiar tamaño o al cargar las fuentes
  useEffect(() => {
    const medir = () => colocar(false);
    void document.fonts?.ready.then(medir);
    window.addEventListener('resize', medir);
    const ro = new ResizeObserver(medir);
    if (nav.current) ro.observe(nav.current);
    return () => {
      window.removeEventListener('resize', medir);
      ro.disconnect();
    };
  }, [colocar]);

  const teclado = (e: KeyboardEvent<HTMLElement>) => {
    const tabs = [...(nav.current?.querySelectorAll<HTMLElement>('.ck-tab') ?? [])];
    const i = tabs.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let j: number | null = null;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j == null) return;
    e.preventDefault();
    tabs[j]!.focus();
    onCambiar(pestanas[j]!.valor);
  };

  return (
    <div className="ck-tabs-wrap" ref={wrap}>
      <nav ref={nav} className={`ck-tabs ${simple ? 'is-plain' : ''}`} role="tablist" aria-label={etiqueta} onKeyDown={teclado}>
        {!simple && <span className="ck-tabs__ind" ref={ind} />}
        {pestanas.map((p) => {
          const on = p.valor === activa;
          return (
            <button
              key={p.valor}
              type="button"
              role="tab"
              className={`ck-tab ${on ? 'is-active' : ''}`}
              data-v={p.valor}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              style={p.color ? ({ '--tc': p.color } as CSSProperties) : undefined}
              onClick={() => !on && onCambiar(p.valor)}
            >
              {p.icono && <Icono n={p.icono} />}
              <span>{p.etiqueta}</span>
              {p.contador != null && <span className={`ck-tab__n ${p.contador === 0 ? 'is-zero' : ''}`}>{p.contador}</span>}
              {p.aviso && <i className="ck-tab__dot" />}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
