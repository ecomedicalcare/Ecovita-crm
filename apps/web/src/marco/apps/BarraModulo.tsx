import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Deslizable, IconoLucide, abrirMenu } from '@/kit';
import { cn } from '@/lib/utils';
import { SECCIONES, esActivo, moduloDeRuta, moduloPorClave, puedeAlguno, puedeVer, rutaDe } from '../catalogo';
import { useCruce } from '../cruce';
import { areaDe } from './areaDe';
import { IconoApp } from './IconoApp';
import { nombreCorto } from './nombres';

/**
 * Barra del módulo en la vista aplicaciones (map-3, docs/plan-modo-aplicaciones.md §3; Carlos 30-dic-2026), como la barra
 * de cada módulo de Kontab: sin barra lateral, se pasa de un módulo a sus hermanos del área sin volver a /apps. Solo en
 * tablet y escritorio (en el celular manda la barra de abajo); el submenú del menú lateral sale como desplegable. Se
 * desliza de lado si no cabe. Las secciones de cada página siguen en sus pestañas (pestañas → filtros → contenido).
 */
const ENLACE =
  'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground no-underline outline-none transition-colors dur-control hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12 [&_svg]:size-4 dark:hover:bg-foreground/8';
const ACTIVO = 'bg-primary/12 font-semibold text-foreground dark:bg-primary-claro/16 [&_svg]:text-primary dark:[&_svg]:text-primary-claro';

export function BarraModulo() {
  const { usuario } = useAuth();
  const { pathname } = useLocation();
  const cruce = useCruce();
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const actual = moduloDeRuta(pathname);
  const area = useMemo(
    () => (actual ? areaDe(actual.k, { secciones: SECCIONES, porClave: moduloPorClave, ver: (m) => puedeVer(m, acceso), verSub: (x) => puedeAlguno(x.p, acceso) }) : null),
    [actual, acceso],
  );
  if (!actual || !area || actual.k === 'dashboard') return null;

  return (
    <Deslizable como="nav" aria-label={`Módulos de ${area.t}`} className="mb-6 flex items-center gap-2 overflow-x-auto max-md:hidden print:hidden">
      <span className="flex shrink-0 items-center gap-2 pr-2 text-sm font-semibold text-foreground">
        <IconoApp clave={actual.k} icono={actual.i} chico />
        {area.t}
      </span>
      {area.entradas.map((e) => {
        if (e.tipo === 'modulo') {
          const activo = e.m.k === actual.k;
          const ruta = rutaDe(e.m);
          return (
            <Link key={e.m.k} to={ruta} onClick={(ev) => cruce(ev, ruta)} className={cn(ENLACE, activo && ACTIVO)} aria-current={activo ? 'page' : undefined}>
              <IconoLucide n={e.m.i} />
              {nombreCorto(e.m.k, e.m.l)}
            </Link>
          );
        }
        const activo = e.mods.some((m) => esActivo(m, pathname));
        return (
          <button
            key={e.clave}
            type="button"
            className={cn(ENLACE, activo && ACTIVO)}
            aria-haspopup="menu"
            onClick={(ev) => abrirMenu(ev.currentTarget, e.mods.map((m) => ({ txt: m.ls ?? m.l, ico: m.i, href: rutaDe(m) })))}
          >
            <IconoLucide n={e.i} />
            {e.l}
            <IconoLucide n="chevron-down" />
          </button>
        );
      })}
    </Deslizable>
  );
}
