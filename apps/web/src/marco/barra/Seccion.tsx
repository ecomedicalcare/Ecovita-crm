import type { KeyboardEvent, MouseEvent } from 'react';
import type { ContadoresMenu } from '@ecovita/shared';
import { Icono, IconoLucide } from '@/kit';
import { esActivo, moduloPorClave, puedeAlguno, puedeVer, slugGrupo, type Acceso, type ModuloCrm, type SeccionCrm, type SubmenuCrm } from '../catalogo';
import { insigniaDe } from '../insignias';
import { cn } from '@/lib/utils';
import { ITEM, ITEM_PADRE_ACTIVO, SEPARADOR } from './clases';
import { Contador, ItemDeshabilitado, ItemModulo } from './ItemMenu';

/**
 * Una sección del menú (el foreach de crmSidebarSecciones() en sidebar.php): separador con su grupo colapsable
 * (setupGroupCollapse) y los ítems o submenús. Sin nada visible, la sección no se dibuja.
 */
export interface PropsSeccion {
  sec: SeccionCrm;
  acceso: Acceso;
  pathname: string;
  contadores: ContadoresMenu | null;
  favs: string[];
  alternarFav: (clave: string) => void;
  subAbiertos: Set<string>;
  alternarSub: (e: MouseEvent<HTMLAnchorElement>, s: SubmenuCrm, hijos: ModuloCrm[]) => void;
  gruposOcultos: Set<string>;
  alternarGrupo: (slug: string) => void;
  alNavegar: () => void;
}

const hijosDe = (s: SubmenuCrm) => s.items.map((k) => moduloPorClave.get(k)).filter((m): m is ModuloCrm => !!m);

/** ¿La sección tiene algo que mostrar? (en el PHP: $html !== '') */
export function seccionVisible(sec: SeccionCrm, acceso: Acceso) {
  return sec.items.some((it) => {
    if (typeof it !== 'string') return true;
    const m = moduloPorClave.get(it);
    return !!m && !(sec.ocultar && !m.soon && !puedeVer(m, acceso));
  });
}

export function Seccion(p: PropsSeccion) {
  const { sec, acceso, pathname, contadores } = p;
  if (!seccionVisible(sec, acceso)) return null;
  const slug = sec.t ? slugGrupo(sec.t) : 'inicio';
  const items = sec.items.map((it) => (typeof it === 'string' ? moduloPorClave.get(it) : it)).filter((x) => !!x);
  const tieneActivo = items.some((it) =>
    'sub' in it ? hijosDe(it).some((m) => esActivo(m, pathname)) : esActivo(it, pathname),
  );
  const oculto = !!sec.t && p.gruposOcultos.has(slug) && !tieneActivo; // nunca esconde el grupo de la página actual
  const teclaGrupo = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      p.alternarGrupo(slug);
    }
  };

  return (
    <>
      {sec.t && (
        <div
          className={cn(SEPARADOR, 'cursor-pointer max-md:cursor-default', oculto && 'group-collapsed [&>.text]:opacity-65 hover:[&>.text]:opacity-100')}
          role="button"
          aria-level={3}
          aria-expanded={!oculto}
          tabIndex={0}
          data-grupo={slug}
          onClick={() => p.alternarGrupo(slug)}
          onKeyDown={teclaGrupo}
        >
          <span className="text">{sec.t}</span>
          <span
            className={cn(
              'sep-chevron inline-flex opacity-45 transition-transform duration-300 group-hover/sep:opacity-85 max-md:hidden md:in-[.collapsed]:hidden [&_svg]:size-3.25',
              oculto && '-rotate-90',
            )}
            aria-hidden="true"
          >
            <Icono n="chevron-down" />
          </span>
        </div>
      )}
      <div className={cn('crm-nav-group relative', !sec.t && 'crm-nav-group--top mb-0.5', oculto && 'group-hidden hidden max-md:block md:in-[.collapsed]:block')}>
        {items.map((it) => {
          if ('sub' in it) return <Submenu key={it.sub} s={it} {...p} />;
          if (sec.ocultar && !it.soon && !puedeVer(it, acceso)) return null; // Gestión / Configuración: sin permiso no se muestra
          return (
            <ItemModulo
              key={it.k}
              m={it}
              puede={puedeVer(it, acceso)}
              activo={esActivo(it, pathname)}
              insignia={insigniaDe(it.k, contadores)}
              estrella={{ esFav: p.favs.includes(it.k), alternar: p.alternarFav }}
              alNavegar={p.alNavegar}
            />
          );
        })}
      </div>
    </>
  );
}

function Submenu({ s, acceso, pathname, contadores, favs, alternarFav, subAbiertos, alternarSub, alNavegar }: PropsSeccion & { s: SubmenuCrm }) {
  if (!puedeAlguno(s.p, acceso)) return <ItemDeshabilitado id={s.sub} etiqueta={s.l} icono={s.i} fase={null} conLabel />;
  const hijos = hijosDe(s);
  const visibles = hijos.filter((m) => puedeVer(m, acceso));
  const padreActivo = hijos.some((m) => esActivo(m, pathname));
  const abierto = subAbiertos.has(s.sub);
  return (
    <>
      <a
        href="#"
        className={cn('crm-nav-item', ITEM, 'grid-cols-item-padre pointer-fine:grid-cols-item-padre-fino [&>.badge-count]:-mr-0.5', padreActivo && ITEM_PADRE_ACTIVO)}
        onClick={(e) => alternarSub(e, s, visibles)}
        aria-haspopup="true"
        aria-controls={s.sub}
        aria-expanded={abierto}
      >
        <IconoLucide n={s.i} className="icon" />
        <span className="text" title={s.l}>{s.l}</span>
        <Contador b={insigniaDe(s.sub, contadores)} />
        <span
          className={cn(
            'crm-nav-toggle inline-flex justify-self-end text-barra/35 transition duration-300 md:in-[.collapsed]:hidden [&_svg]:size-3.75',
            abierto && 'open rotate-180 text-barra/65',
          )}
          aria-hidden="true"
        >
          <IconoLucide n="chevron-down" />
        </span>
      </a>
      <div
        id={s.sub}
        className={cn(
          'crm-submenu mr-3 ml-8.25 max-h-0 overflow-hidden border-l border-barra/10 pl-3.5 opacity-0 transition-all duration-400 ease-suave pointer-fine:ml-7.25 md:in-[.collapsed]:max-h-0! md:in-[.collapsed]:opacity-0!',
          abierto && 'open mt-0.5 mb-1 max-h-100 opacity-100',
        )}
        role="menu"
      >
        {visibles.map((m) => (
          <ItemModulo
            key={m.k}
            m={m}
            sub
            puede
            activo={esActivo(m, pathname)}
            insignia={insigniaDe(m.k, contadores)}
            estrella={{ esFav: favs.includes(m.k), alternar: alternarFav }}
            alNavegar={alNavegar}
          />
        ))}
      </div>
    </>
  );
}
