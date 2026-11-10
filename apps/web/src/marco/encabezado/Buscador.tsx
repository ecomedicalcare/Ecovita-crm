import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icono } from '@/kit';
import { moduloPorClave, rutaDe, type ModuloCrm } from '../catalogo';
import { avisoHeader } from './avisoHeader';

/**
 * Buscador / paleta de comandos del header = header-crm.php (Ronda 12): ignora acentos y mayúsculas, resalta lo
 * encontrado, muestra los recientes (localStorage «crm_modulos_recientes», la misma clave del CRM) y acciones rápidas.
 * Ctrl/⌘ + K siempre; «/» solo si la página no tiene su propio buscador. En celular se abre con la lupa.
 */
export interface Accion {
  key: string;
  label: string;
  icon: string;
  kw: string;
  danger?: boolean;
  run: () => void;
}
type Opcion = { tipo: 'mod'; m: ModuloCrm } | { tipo: 'accion'; a: Accion };

const LS = 'crm_modulos_recientes';
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const leerRecientes = (): string[] => {
  try {
    return (JSON.parse(localStorage.getItem(LS) ?? '[]') as string[]) || [];
  } catch {
    return [];
  }
};
/** Registra el módulo actual como reciente (los últimos 5). */
export function registrarReciente(clave: string) {
  try {
    localStorage.setItem(LS, JSON.stringify([clave, ...leerRecientes().filter((k) => k !== clave)].slice(0, 5)));
  } catch {
    /* sin almacenamiento: no hay recientes */
  }
}

function Marcado({ texto, q }: { texto: string; q: string }) {
  const i = q ? norm(texto).indexOf(q) : -1;
  if (i < 0) return <>{texto}</>;
  return (
    <>
      {texto.slice(0, i)}
      <mark>{texto.slice(i, i + q.length)}</mark>
      {texto.slice(i + q.length)}
    </>
  );
}

interface Props {
  modulos: ModuloCrm[];
  acciones: Accion[];
  actual: string;
  abiertoMovil: boolean;
  setAbiertoMovil: (v: boolean) => void;
}

export function Buscador({ modulos, acciones, actual, abiertoMovil, setAbiertoMovil }: Props) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const envoltura = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();

  const coincide = (o: { label: string; group?: string; kw?: string; key: string }, palabras: string[]) => {
    const hay = norm(`${o.label} ${o.group ?? ''} ${o.kw ?? ''} ${o.key}`);
    return palabras.every((p) => hay.includes(p));
  };

  const { secciones, q } = useMemo(() => {
    const q = norm(texto.trim());
    const palabras = q.split(/\s+/).filter(Boolean);
    const mod = (m: ModuloCrm): Opcion => ({ tipo: 'mod', m });
    const acc = (a: Accion): Opcion => ({ tipo: 'accion', a });
    if (!palabras.length) {
      const rec = leerRecientes().map((k) => modulos.find((m) => m.k === k)).filter((m): m is ModuloCrm => !!m && !m.soon && m.k !== actual);
      return { q, secciones: [...(rec.length ? [['Recientes', rec.map(mod)] as const] : []), ['Acciones rápidas', acciones.map(acc)] as const] };
    }
    const comoOpcion = (m: ModuloCrm) => ({ label: m.l, group: m.g, kw: m.kw, key: m.k });
    const mods = modulos.filter((m) => coincide(comoOpcion(m), palabras));
    mods.sort((a, b) => (norm(b.l).startsWith(q) ? 1 : 0) - (norm(a.l).startsWith(q) ? 1 : 0));
    const disp = mods.filter((m) => !m.soon);
    const prox = mods.filter((m) => m.soon);
    const accs = acciones.filter((a) => coincide(a, palabras));
    return {
      q: palabras[0] ?? '',
      secciones: [
        ...(disp.length ? [['Módulos', disp.map(mod)] as const] : []),
        ...(accs.length ? [['Acciones', accs.map(acc)] as const] : []),
        ...(prox.length ? [['Próximamente', prox.map(mod)] as const] : []),
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, modulos, acciones, actual, abierto]);
  const items = secciones.flatMap(([, ops]) => ops);

  useEffect(() => setActivo(0), [texto]);
  useEffect(() => {
    lista.current?.querySelector('.hsr-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [activo]);

  const cerrar = (limpiar: boolean) => {
    setAbierto(false);
    setAbiertoMovil(false);
    if (limpiar) setTexto('');
  };
  const elegir = (o: Opcion) => {
    if (o.tipo === 'accion') {
      cerrar(true);
      input.current?.blur();
      o.a.run();
      return;
    }
    if (o.m.soon || !o.m.u) {
      avisoHeader('hourglass', 'está en desarrollo', { resaltado: o.m.l, tono: 'warn' });
      cerrar(true);
      return;
    }
    cerrar(true);
    input.current?.blur();
    navegar(rutaDe(o.m));
  };

  // Clic fuera cierra; Ctrl/⌘ + K y «/» abren
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (envoltura.current && !envoltura.current.contains(e.target as Node)) cerrar(false);
    };
    const tecla = (e: globalThis.KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      const enCampo = !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
      const slash = e.key === '/' && !enCampo && !e.ctrlKey && !e.metaKey && !document.querySelector('.ck-search input, [data-hotkey-slash]') && !document.querySelector('.swal2-container');
      if (((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) || slash) {
        e.preventDefault();
        if (envoltura.current && getComputedStyle(envoltura.current).display === 'none') setAbiertoMovil(true);
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener('click', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('click', fuera);
      document.removeEventListener('keydown', tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (abiertoMovil) input.current?.focus();
  }, [abiertoMovil]);

  const teclado = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      cerrar(true);
      input.current?.blur();
      return;
    }
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActivo((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && items[activo]) {
      e.preventDefault();
      elegir(items[activo]!);
    }
  };

  const idDe = (o: Opcion) => `hsr-${o.tipo === 'mod' ? o.m.k : o.a.key}`;
  let n = -1;
  return (
    <div className={`header-search-wrapper${abierto ? ' is-open' : ''}${abiertoMovil ? ' is-mobile-open' : ''}`} id="headerSearchWrapper" ref={envoltura}>
      <div className="header-search-box" id="headerSearchBox">
        <span className="header-search-icon">
          <Icono n="search" />
        </span>
        <input
          ref={input}
          type="text"
          id="headerSearchInput"
          className="header-search-input"
          placeholder="Buscar módulo o acción…"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={abierto}
          aria-controls="hsrList"
          aria-autocomplete="list"
          aria-activedescendant={abierto && items[activo] ? idDe(items[activo]!) : undefined}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={teclado}
        />
        <kbd className="header-search-kbd" id="headerSearchKbd">{esMac ? '⌘ K' : 'Ctrl K'}</kbd>
      </div>
      <div className="header-search-results" id="headerSearchResults" style={{ display: abierto ? 'block' : 'none' }}>
        <div className="hsr-list" id="hsrList" role="listbox" ref={lista}>
          {!items.length && texto.trim() !== '' && (
            <div className="hsr-empty">
              <Icono n="search-x" />
              <span>
                Nada coincide con «<strong>{texto.trim()}</strong>»
              </span>
            </div>
          )}
          {secciones.map(([titulo, ops]) => (
            <Fragment key={titulo}>
              <div className="hsr-section-label">{titulo}</div>
              {ops.map((o) => {
                n += 1;
                const i = n;
                const soon = o.tipo === 'mod' && !!o.m.soon;
                const label = o.tipo === 'mod' ? o.m.l : o.a.label;
                return (
                  <div
                    key={idDe(o)}
                    id={idDe(o)}
                    className={`hsr-item${soon ? ' is-soon' : ''}${o.tipo === 'accion' && o.a.danger ? ' is-danger' : ''}${i === activo ? ' active' : ''}`}
                    role="option"
                    aria-selected={i === activo}
                    tabIndex={-1}
                    onClick={() => elegir(o)}
                    onMouseMove={() => i !== activo && setActivo(i)}
                  >
                    <div className="hsr-icon">
                      <Icono n={o.tipo === 'mod' ? o.m.i : o.a.icon} />
                    </div>
                    <div className="hsr-text">
                      <div className="hsr-label">
                        <Marcado texto={label} q={q} />
                      </div>
                      <div className="hsr-sub">{o.tipo === 'accion' ? 'Acción' : soon ? `En desarrollo · ${o.m.g}` : o.m.g}</div>
                    </div>
                    {soon ? (
                      <span className="hsr-badge-soon">Próximamente</span>
                    ) : o.tipo === 'mod' ? (
                      <span className="hsr-go">
                        <Icono n="corner-down-left" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div className="hsr-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> moverse
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> cerrar
          </span>
        </div>
      </div>
    </div>
  );
}

export const moduloAgenda = () => moduloPorClave.get('agenda');
