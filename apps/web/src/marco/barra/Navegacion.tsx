import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { cn } from '@/lib/utils';
import { GOTA, GOTA_SALTO, RAIL, SEPARADOR } from './clases';
import { useLocation } from 'react-router-dom';
import type { ContadoresMenu } from '@ecovita/shared';
import { useScrollSutil } from '@/kit/useScrollSutil';
import { esActivo, moduloPorClave, puedeVer, SECCIONES, slugGrupo, type Acceso, type ModuloCrm, type SubmenuCrm } from '../catalogo';
import { useBarra } from '../estado';
import { insigniaDe } from '../insignias';
import { Flyout, type DatosFlyout } from './Flyout';
import { ItemEnlace } from './ItemMenu';
import { Seccion } from './Seccion';
import { useFavoritos } from './useFavoritos';
import { usePildoraIndicador } from './usePildoraIndicador';
import { VistaPrevia, type Previa } from './VistaPrevia';
import { useSeccionesMenu } from '../personalizar/menu';

/**
 * <nav class="crm-nav"> del menú: píldora, indicador, Favoritos, secciones, submenús / flyout, teclado
 * (↑ ↓ Inicio Fin; Enter o espacio en un ítem deshabilitado abre su vista previa) y scroll sin barra.
 */
const leerGrupos = () =>
  new Set(
    SECCIONES.flatMap((s) => (s.t ? [slugGrupo(s.t)] : [])).filter((slug) => {
        try {
          return localStorage.getItem(`navGroup_${slug}`) === 'true';
        } catch {
          return false;
        }
      }),
  );

/** Submenús que contienen la página actual (se abren solos, como en el PHP). */
const subsActivos = (pathname: string) =>
  SECCIONES.flatMap((s) => s.items).filter(
    (it): it is SubmenuCrm => typeof it !== 'string' && it.items.some((k) => { const m = moduloPorClave.get(k); return !!m && esActivo(m, pathname); }),
  ).map((s) => s.sub);

export function Navegacion({ acceso, contadores }: { acceso: Acceso; contadores: ContadoresMenu | null }) {
  const { pathname } = useLocation();
  const barra = useBarra();
  const navRef = useRef<HTMLElement>(null);
  const { favs, alternar: alternarFav } = useFavoritos();
  // Configuración sale de la lista: va abajo, en el pie del menú (Carlos, 5-dic-2026)
  const secciones = useSeccionesMenu().filter((s) => s.t !== 'Configuración');
  const [subAbiertos, setSubAbiertos] = useState(() => new Set(subsActivos(pathname)));
  const [grupos, setGrupos] = useState(leerGrupos);
  const [flyout, setFlyout] = useState<DatosFlyout | null>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const colapsadoEscritorio = barra.clases.collapsed && !barra.movil;

  const { indicador, pildora } = usePildoraIndicador(navRef, [pathname, subAbiertos, grupos, favs, barra.version, barra.clases.collapsed]);
  useScrollSutil(navRef, undefined, [], { fija: true });

  // Al cambiar de página: se abre el submenú de la página nueva, se cierran el flyout y el panel del celular
  useEffect(() => {
    setSubAbiertos((a) => new Set([...a, ...subsActivos(pathname)]));
    setFlyout(null);
  }, [pathname]);
  // Al soltar el menú (fijado → colapsado) se cierran todos los submenús y el flyout (closeAllSubmenus)
  useEffect(() => {
    setFlyout(null);
    if (colapsadoEscritorio) setSubAbiertos(new Set());
  }, [colapsadoEscritorio, barra.version]);

  const cerrarFlyout = useCallback((devolverFoco: boolean) => {
    setFlyout((f) => {
      if (devolverFoco) f?.toggle.focus();
      return null;
    });
  }, []);

  const alternarSub = (e: MouseEvent<HTMLAnchorElement>, s: SubmenuCrm, hijos: ModuloCrm[]) => {
    e.preventDefault();
    e.stopPropagation();
    const toggle = e.currentTarget;
    if (colapsadoEscritorio) {
      const yaAbierto = flyout?.toggle === toggle;
      setFlyout(yaAbierto ? null : { toggle, titulo: s.l, items: hijos, conTeclado: e.detail === 0 });
      return;
    }
    setSubAbiertos((a) => {
      const n = new Set(a);
      if (n.has(s.sub)) n.delete(s.sub);
      else n.add(s.sub);
      return n;
    });
  };

  const alternarGrupo = (slug: string) => {
    if (colapsadoEscritorio) return;
    setGrupos((g) => {
      const n = new Set(g);
      const oculto = !n.has(slug);
      if (oculto) n.add(slug);
      else n.delete(slug);
      try {
        localStorage.setItem(`navGroup_${slug}`, String(oculto));
      } catch {
        /* sin almacenamiento */
      }
      return n;
    });
  };

  const abrirPrevia = (el: HTMLElement) =>
    setPrevia({
      id: el.dataset.moduloId ?? '',
      nombre: (el.dataset.label ?? el.querySelector('.text')?.textContent ?? el.dataset.moduloId ?? '').trim(),
      icono: moduloPorClave.get(el.dataset.moduloId ?? '')?.i ?? SECCIONES.flatMap((s) => s.items).find((it): it is SubmenuCrm => typeof it !== 'string' && it.sub === el.dataset.moduloId)?.i ?? 'lock',
      fase: el.dataset.sinAcceso === '1' ? null : (/badge-(f\d)/.exec(el.querySelector('.badge-phase')?.className ?? '')?.[1] ?? 'f2'),
      volver: el,
    });

  const alClic = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('.crm-nav-item-disabled[data-modulo-id]');
    if (!el) return;
    e.preventDefault();
    abrirPrevia(el);
  };

  const teclado = (e: KeyboardEvent) => {
    const des = (e.target as Element).closest<HTMLElement>('.crm-nav-item-disabled');
    if (des && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      abrirPrevia(des);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !navRef.current) return;
    const items = Array.from(navRef.current.querySelectorAll<HTMLElement>('.crm-nav-item, .crm-submenu.open .crm-submenu-item')).filter((el) => el.offsetParent !== null);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const sig = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[sig]?.focus();
  };

  // Favoritos: copias de los enlaces marcados que el usuario puede abrir (los que ya no existen se ignoran)
  const favoritos = favs.map((k) => moduloPorClave.get(k)).filter((m): m is ModuloCrm => !!m && !m.soon && !!m.u && puedeVer(m, acceso));
  const enSubmenu = (k: string) => SECCIONES.some((s) => s.items.some((it) => typeof it !== 'string' && it.items.includes(k)));

  return (
    <nav
      ref={navRef}
      className="crm-nav has-hover-pill relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pt-1.5 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Navegación principal" onClick={alClic} onKeyDown={teclado}>
      {/* La píldora del hover la mueve JS (usePildoraIndicador): top, left, ancho, alto y opacidad */}
      <span
        ref={pildora}
        className="crm-nav-hover pointer-events-none absolute z-0 rounded-md bg-barra-hover in-data-[sb=paleta]:bg-barra/7 in-data-[sb=boton]:bg-barra/7 opacity-0 transition-[top,left,width,height,opacity] duration-300 ease-suave print:hidden"
        aria-hidden="true"
      />
      {/* Liquid rail del ítem activo (ui-6b, ui-marco-1 S4): la pastilla y dos gotas que saltan, unidas por el filtro líquido
          (el mismo de PestanasGoo). Opacas dentro de la capa (el filtro necesita alfa alta); la capa da el tono suave. */}
      <span ref={indicador} className={RAIL} aria-hidden="true">
        <svg className="absolute size-0" aria-hidden="true" focusable="false">
          <filter id="crmRail">
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" />
            <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="g" />
            <feComposite in="SourceGraphic" in2="g" operator="atop" />
          </filter>
        </svg>
        <i data-gota="cuerpo" className={GOTA} />
        <i data-gota="salto" className={GOTA_SALTO} />
        <i data-gota="salto" className={GOTA_SALTO} />
      </span>

      <div className="crm-favs mb-1" id="crmFavs" hidden={!favoritos.length}>
        <div className={cn(SEPARADOR, 'crm-nav-separator--fav cursor-default')} role="heading" aria-level={3}>
          <span className="text">Favoritos</span>
        </div>
        <div className="crm-nav-group crm-favs__list relative" id="crmFavsList">
          {favoritos.map((m) => {
            const activo = esActivo(m, pathname);
            return (
              <ItemEnlace
                key={m.k}
                m={m}
                sub={enSubmenu(m.k)}
                activo={false}
                claseCopia={`crm-nav-item is-fav is-fav-clone${activo ? ' active' : ''}`}
                insignia={insigniaDe(m.k, contadores)}
                estrella={{ esFav: true, alternar: alternarFav }}
                alNavegar={barra.cerrar}
              />
            );
          })}
        </div>
      </div>

      {secciones.map((sec, i) => (
        <Seccion
          key={sec.t ?? `s${i}`}
          sec={sec}
          acceso={acceso}
          pathname={pathname}
          contadores={contadores}
          favs={favs}
          alternarFav={alternarFav}
          subAbiertos={subAbiertos}
          alternarSub={alternarSub}
          gruposOcultos={grupos}
          alternarGrupo={alternarGrupo}
          alNavegar={barra.cerrar}
        />
      ))}

      <Flyout datos={flyout} pathname={pathname} contadores={contadores} cerrar={cerrarFlyout} />
      <VistaPrevia previa={previa} cerrar={() => setPrevia(null)} />
    </nav>
  );
}
