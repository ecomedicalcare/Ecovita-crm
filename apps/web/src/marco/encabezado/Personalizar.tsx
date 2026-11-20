import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Preferencias } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { useScrollSutil } from '@/kit/useScrollSutil';
import { usePreferencias } from './usePreferencias';

/**
 * Botón «Personalizar» del header (#crmPrefsBtn) + panel = assets/js/crm-prefs.js (Ronda 61): tema, paleta, «Clásico
 * marino», sidebar, densidad, contenedor y efectos. Mismo HTML (.crm-prefs, .crm-prefs__opt…) para que shell-v2.css
 * lo pinte igual. Esc, ✕ o tocar fuera cierran; el foco no sale del panel mientras está abierto.
 */
const I: Record<string, ReactNode> = {
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  auto: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" /></>,
  d1: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M3 14h18" /></>,
  d2: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 12h18" /></>,
  d3: <><rect x="3" y="4" width="18" height="7" rx="2" /><rect x="3" y="13" width="18" height="7" rx="2" /></>,
  fluid: <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />,
  boxed: <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z" />,
};
const svg = (k: string) => <svg viewBox="0 0 24 24" aria-hidden="true">{I[k]}</svg>;
const muestras = (colores: [string, string?][]) => (
  <span className="sw">
    {colores.map(([c, borde]) => <i key={c} style={{ background: c, borderColor: borde }} />)}
  </span>
);
const PALS: [Preferencias['paleta'], string, string[], string?][] = [
  ['cielo', 'Cielo y aguamarina', ['#1a66d6', '#0a7f89', '#7fb4ff']],
  ['marca', 'Marca Ecomedicc', ['#093b60', '#009ca6', '#e0705a']],
  ['clinica', 'Clínica', ['#0d9488', '#14b8a6', '#6366f1']],
  ['salvia', 'Salvia', ['#2f6b52', '#8fcfae', '#e6a23c']],
  ['sereno', 'Sereno', ['#1e5b7a', '#7fb8d8', '#e08a5c']],
  ['crepusculo', 'Crepúsculo', ['#1c2541', '#5bc0de', '#d97706']],
];
const EFECTOS: [keyof Preferencias, string, string][] = [
  ['corriente', 'Corriente de fondo', 'Luz suave que fluye detrás del vidrio'],
  ['movimiento', 'Movimiento', 'Animaciones y rebotes'],
  ['vidrio', 'Transparencia', 'Vidrio esmerilado; apágalo en equipos lentos'],
];

export function Personalizar() {
  const { prefs, cambiar, restablecer } = usePreferencias();
  const [abierto, setAbierto] = useState(false);
  const [montado, setMontado] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const foco = useRef<HTMLElement | null>(null);
  useScrollSutil(cuerpo, panel, [montado]);

  useEffect(() => {
    document.documentElement.classList.toggle('crm-prefs-open', abierto);
    if (abierto) {
      const t = window.setTimeout(() => (panel.current?.querySelector<HTMLElement>('.crm-prefs__opt.is-on') ?? panel.current?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }), 60);
      return () => window.clearTimeout(t);
    }
  }, [abierto]);

  const abrir = () => {
    foco.current = document.activeElement as HTMLElement | null;
    setMontado(true);
    setAbierto(true);
  };
  const cerrar = () => {
    if (!abierto) return;
    setAbierto(false);
    foco.current?.focus?.({ preventScroll: true });
  };
  const teclado = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
      return;
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const f = panel.current.querySelectorAll<HTMLElement>('button, input');
    const a = f[0];
    const z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) {
      e.preventDefault();
      z?.focus();
    } else if (!e.shiftKey && document.activeElement === z) {
      e.preventDefault();
      a?.focus();
    }
  };

  const marino = prefs.paleta === 'marino';
  const opt = <G extends 'tema' | 'paleta' | 'sidebar' | 'densidad' | 'contenedor'>(g: G, v: Preferencias[G], label: string, inner: ReactNode, badge?: string) => {
    const on = g === 'sidebar' && marino ? v === 'marino' : prefs[g] === v;
    const alClic = () => {
      // al salir de «Clásico marino» vuelve el sidebar de vidrio
      const extra: Partial<Preferencias> = g === 'paleta' && marino && prefs.sidebar === 'marino' ? { sidebar: 'vidrio' } : {};
      cambiar(g, v, extra);
    };
    return (
      <button type="button" className={`crm-prefs__opt${on ? ' is-on' : ''}`} data-g={g} data-v={v} aria-pressed={on} onClick={alClic}>
        {badge && <em>{badge}</em>}
        {inner}
        <span>{label}</span>
      </button>
    );
  };

  return (
    <>
      <button
        className="crm-header-notif-btn crm-prefs-btn"
        id="crmPrefsBtn"
        type="button"
        title="Personalizar"
        aria-label="Personalizar el aspecto del CRM"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={(e) => {
          e.stopPropagation();
          if (abierto) cerrar();
          else abrir();
        }}
      >
        <Icono n="sliders-horizontal" />
      </button>
      {montado &&
        createPortal(
          <>
            <div className="crm-prefs-scrim" onClick={cerrar} />
            <aside ref={panel} className="crm-prefs" id="crmPrefs" role="dialog" aria-modal="true" aria-labelledby="crmPrefsTitulo" aria-hidden={!abierto} onKeyDown={teclado}>
              <div className="crm-prefs__h">
                <div>
                  <b id="crmPrefsTitulo">Personalizar</b>
                  <small>Se guarda en tu usuario.</small>
                </div>
                <button type="button" className="crm-prefs__x" aria-label="Cerrar" onClick={cerrar}>
                  {svg('x')}
                </button>
              </div>
              <div className="crm-prefs__b" ref={cuerpo}>
                <h6>Tema</h6>
                <div className="crm-prefs__g">
                  {opt('tema', 'light', 'Claro', svg('sun'))}
                  {opt('tema', 'dark', 'Oscuro', svg('moon'))}
                  {opt('tema', 'auto', 'Automático', svg('auto'))}
                </div>
                <h6>Paleta de colores</h6>
                <div className="crm-prefs__g c2">{PALS.map(([v, l, c]) => <Fragment key={v}>{opt('paleta', v, l, muestras(c.map((x) => [x])), v === prefs.paleta_defecto ? 'Predeterminada' : undefined)}</Fragment>)}</div>
                {!marino && prefs.paleta !== prefs.paleta_defecto && (
                  <button type="button" className="crm-prefs__fav" onClick={() => { cambiar('paleta_defecto', prefs.paleta as Preferencias['paleta_defecto']); toast('ok', `«${PALS.find(([v]) => v === prefs.paleta)?.[1]}» es ahora tu paleta predeterminada`); }}>
                    {svg('star')} Usar «{PALS.find(([v]) => v === prefs.paleta)?.[1]}» como predeterminada
                  </button>)}
                <h6>Personalización especial</h6>
                <button
                  type="button"
                  className={`crm-prefs__especial${marino ? ' is-on' : ''}`}
                  aria-pressed={marino}
                  onClick={() => {
                    cambiar('paleta', 'marino', { sidebar: 'marino' });
                    toast('ok', 'Clásico marino aplicado');
                  }}
                >
                  <span className="mk" />
                  <span>
                    <b>Clásico marino</b>
                    <small>El sidebar azul marino del CRM. En oscuro, todo en la familia marina con azul cielo y aguamarina.</small>
                  </span>
                </button>
                <h6>Sidebar</h6>
                <div className="crm-prefs__g c2">
                  {opt('sidebar', 'vidrio', 'Vidrio claro', muestras([['#ffffff', '#d9e4ea'], ['#eef4fb']]))}
                  {opt('sidebar', 'marino', 'Azul marino', muestras([['#1a2f4d'], ['#0f1f33']]))}
                </div>
                <h6>Densidad</h6>
                <div className="crm-prefs__g">
                  {opt('densidad', 'compacta', 'Compacta', svg('d1'))}
                  {opt('densidad', 'comoda', 'Cómoda', svg('d2'))}
                  {opt('densidad', 'amplia', 'Amplia', svg('d3'))}
                </div>
                <h6>Contenedor</h6>
                <div className="crm-prefs__g c2">
                  {opt('contenedor', 'fluido', 'Fluido', svg('fluid'))}
                  {opt('contenedor', 'encajado', 'Encajado', svg('boxed'))}
                </div>
                <h6>Efectos</h6>
                {EFECTOS.map(([k, t, d]) => (
                  <label key={k} className="crm-prefs__sw">
                    <span>
                      {t}
                      <small>{d}</small>
                    </span>
                    <input type="checkbox" data-fx={k} checked={!!prefs[k]} onChange={(e) => cambiar(k, e.target.checked as never)} />
                    <span className="t" aria-hidden="true" />
                  </label>
                ))}
              </div>
              <div className="crm-prefs__f">
                <button type="button" onClick={restablecer}>
                  Restablecer predeterminados
                </button>
              </div>
            </aside>
          </>,
          document.body,
        )}
    </>
  );
}
