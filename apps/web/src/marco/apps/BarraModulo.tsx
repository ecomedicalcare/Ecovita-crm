import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { IconoLucide, abrirMenu } from '@/kit';
import { ACTIVO, ENLACE, Fila } from './FilaBarra';
import { menuDe } from './menuPropio';
import { MenuPropioBarra } from './MenuPropioBarra';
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
  if (!actual || actual.k === 'dashboard' || actual.k === 'apps') return null;
  // map-4: el módulo con menú propio lo muestra; sus vecinos pasan al nombre del módulo
  const menu = menuDe(actual.k, (p) => puedeAlguno(p, acceso));
  if (menu) return <MenuPropioBarra key={actual.k} actual={actual} menu={menu} area={area} />;
  if (!area) return null;

  return (
    <Fila etiqueta={`Módulos de ${area.t}`}>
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
            aria-label={e.l}
            onClick={(ev) => abrirMenu(ev.currentTarget, e.mods.map((m) => ({ txt: m.ls ?? m.l, ico: m.i, href: rutaDe(m), actual: esActivo(m, pathname) })))}
          >
            <IconoLucide n={e.i} />
            {e.l}
            <IconoLucide n="chevron-down" />
          </button>
        );
      })}
    </Fila>
  );
}
