import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icono } from '@/kit';
import { moduloPorClave, rutaDe, type ModuloCrm } from '../catalogo';
import { cn } from '@/lib/utils';
import { avisoHeader } from './avisoHeader';
import { TECLA } from './clases';
import { Resultados } from './Resultados';
import { precargarRuta } from '../precarga';

/**
 * Buscador / paleta de comandos del header = header-crm.php (Ronda 12): ignora acentos y mayúsculas, resalta lo
 * encontrado, muestra los recientes (localStorage «crm_modulos_recientes», la misma clave del CRM) y acciones rápidas.
 * Ctrl/⌘ + K siempre; «/» solo si la página no tiene su propio buscador. En celular se abre con la lupa.
 * Estilos con Tailwind (fase B2): si la cabecera es angosta (@container) el buscador se esconde y la lupa lo abre encima.
 */
export interface Accion {
  key: string;
  label: string;
  icon: string;
  kw: string;
  danger?: boolean;
  run: () => void;
}
export type Opcion = { tipo: 'mod'; m: ModuloCrm } | { tipo: 'accion'; a: Accion };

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

  // REN-310: el filtro trabaja con el texto diferido, así escribir nunca espera a que se rehaga la lista
  const textoDif = useDeferredValue(texto);
  const { secciones, q } = useMemo(() => {
    const q = norm(textoDif.trim());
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
  }, [textoDif, modulos, acciones, actual, abierto]);
  const items = secciones.flatMap(([, ops]) => ops);

  useEffect(() => setActivo(0), [textoDif]);
  useEffect(() => {
    if (!abierto) return; // cerrado no hay lista que mover (y medir al montar retrasaba el primer pintado)
    lista.current?.querySelector('.hsr-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [activo, abierto]);
  // PRE-004: el módulo resaltado se precarga (pantalla y datos), así Enter lo abre completo como un clic del menú
  const resaltado = abierto ? items[activo] : undefined;
  const rutaResaltada = resaltado && resaltado.tipo !== 'accion' && !resaltado.m.soon && resaltado.m.u ? rutaDe(resaltado.m) : '';
  useEffect(() => {
    if (!rutaResaltada) return;
    const t = window.setTimeout(() => precargarRuta(rutaResaltada), 250); // tras una pausa al escribir, no en cada tecla
    return () => window.clearTimeout(t);
  }, [rutaResaltada]);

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
      const slash = e.key === '/' && !enCampo && !e.ctrlKey && !e.metaKey && !document.querySelector('.ck-search input, [data-hotkey-slash]') && !document.querySelector('.ck-modal-ov');
      if (((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) || slash) {
        e.preventDefault();
        if (envoltura.current && getComputedStyle(envoltura.current).display === 'none') setAbiertoMovil(true);
        input.current?.focus();
        input.current?.select();
      }
    };
    // El botón «Buscar» del menú lateral y de la barra inferior del celular
    const abrir = () => { if (envoltura.current && getComputedStyle(envoltura.current).display === 'none') setAbiertoMovil(true); window.setTimeout(() => input.current?.focus(), 0); };
    document.addEventListener('click', fuera);
    document.addEventListener('keydown', tecla);
    window.addEventListener('eco:buscar', abrir);
    return () => {
      window.removeEventListener('eco:buscar', abrir);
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
    <div
      className={cn(
        'header-search-wrapper relative max-w-115 min-w-0 shrink grow basis-85 @max-7xl:max-w-75 @max-7xl:basis-50',
        abiertoMovil ? '@max-3xl:absolute @max-3xl:inset-x-3 @max-3xl:top-1/2 @max-3xl:z-5 @max-3xl:block @max-3xl:max-w-none @max-3xl:-translate-y-1/2' : '@max-3xl:hidden',
        abierto && 'is-open',
      )}
      id="headerSearchWrapper"
      ref={envoltura}
    >
      <div
        className={cn(
          'header-search-box flex items-center gap-2 rounded-md border border-border/95 bg-card py-1.5 pr-2 pl-3 shadow-none transition duration-200 focus-within:border-primary/45 focus-within:ring-4 focus-within:ring-ring/15 dark:border-transparent dark:bg-foreground/5 dark:shadow-none dark:focus-within:border-primary-claro/50',
          abiertoMovil && '@max-3xl:border-primary @max-3xl:bg-card @max-3xl:shadow-lg dark:@max-3xl:bg-card',
        )}
        id="headerSearchBox"
      >
        <span className="header-search-icon inline-flex shrink-0 text-muted-foreground [&_svg]:size-4.25">
          <Icono n="search" />
        </span>
        <input
          ref={input}
          type="text"
          id="headerSearchInput"
          className="header-search-input min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-sm text-foreground outline-none placeholder:text-muted-foreground"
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
        <kbd className={cn(TECLA, 'header-search-kbd shrink-0 rounded-md bg-card px-1.75 py-0.5 font-bold @max-7xl:hidden', abierto && 'opacity-50')} id="headerSearchKbd">
          {esMac ? '⌘ K' : 'Ctrl K'}
        </kbd>
      </div>
      <Resultados abierto={abierto} movil={abiertoMovil} texto={texto} q={q} secciones={secciones} activo={activo} setActivo={setActivo} elegir={elegir} idDe={idDe} lista={lista} />
    </div>
  );
}

export const moduloAgenda = () => moduloPorClave.get('agenda');
