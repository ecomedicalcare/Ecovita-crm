import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BotonEnlace, IconoLucide, abrirMenu } from '@/kit';
import { cn } from '@/lib/utils';
import type { ModuloCrm } from '../catalogo';
import type { AreaBarra } from './areaDe';
import { ACTIVO, ENLACE, Fila } from './FilaBarra';
import { IconoApp } from './IconoApp';
import { itemsEntradas, itemsVecinos } from './itemsMenu';
import { esActual, type MenuPropio } from './menuPropio';
import { nombreCorto } from './nombres';
import { useDesborde } from './useDesborde';

/**
 * Menú propio del módulo en la vista aplicaciones (map-4; maqueta aprobada por Carlos el 31-dic-2026): botón de todas las
 * aplicaciones, «Nombre ▾» con los módulos vecinos del área, las secciones del módulo (un grupo abre su lista), Informes y
 * Configuración, y la acción principal a la derecha. Solo en tablet y escritorio; en el celular lo abre el título.
 */
export function MenuPropioBarra({ actual, menu, area }: { actual: ModuloCrm; menu: MenuPropio; area: AreaBarra | null }) {
  const { pathname, search: deRuta } = useLocation();
  // Las pestañas del kit cambian la dirección con replaceState (sin avisar al router): «crm:url» vuelve a leerla
  const [search, setSearch] = useState(deRuta);
  useEffect(() => {
    setSearch(location.search);
    const leer = () => setSearch(location.search);
    window.addEventListener('crm:url', leer);
    return () => window.removeEventListener('crm:url', leer);
  }, [deRuta]);
  const { zona, mas, caben } = useDesborde(menu.entradas.length);
  const fuera = menu.entradas.slice(caben);
  const nombre = nombreCorto(actual.k, actual.l);
  const vecinos = itemsVecinos(area, pathname, menu.entradas);
  return (
    <Fila etiqueta={`Menú de ${nombre}`}>
      <Link to="/apps" className={cn(ENLACE, 'px-2')} aria-label="Todas las aplicaciones" title="Todas las aplicaciones">
        <IconoLucide n="layout-grid" />
      </Link>
      {vecinos.length > 1 ? (
        <button type="button" className={cn(ENLACE, 'font-semibold text-foreground')} aria-haspopup="menu" aria-label={`${nombre}: otros módulos de ${area?.t}`} onClick={(ev) => abrirMenu(ev.currentTarget, vecinos)}>
          <IconoApp clave={actual.k} icono={actual.i} chico />
          {nombre}
          <IconoLucide n="chevron-down" />
        </button>
      ) : (
        <span className="flex shrink-0 items-center gap-2 px-4 text-sm font-semibold text-foreground">
          <IconoApp clave={actual.k} icono={actual.i} chico />
          {nombre}
        </span>
      )}
      <span aria-hidden className="mx-2 h-6 w-px shrink-0 bg-border" />
      <div ref={zona} className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
      {menu.entradas.map((e, i) => {
        const oculta = i >= caben ? 'hidden' : undefined;
        if (!('items' in e)) {
          const activo = esActual(e.href, pathname, search);
          return (
            <Link key={e.href} data-entrada to={e.href} className={cn(ENLACE, activo && ACTIVO, oculta)} aria-current={activo ? 'page' : undefined}>
              <IconoLucide n={e.i} />
              {e.l}
            </Link>
          );
        }
        const activo = e.items.some((x) => esActual(x.href, pathname, search));
        return (
          <button key={e.l} data-entrada type="button" className={cn(ENLACE, activo && ACTIVO, oculta)} aria-haspopup="menu" onClick={(ev) => abrirMenu(ev.currentTarget, itemsEntradas(e.items, pathname, search))}>
            <IconoLucide n={e.i} />
            {e.l}
            <IconoLucide n="chevron-down" />
          </button>
        );
      })}
      {fuera.length > 0 && (
        <button ref={mas} type="button" className={cn(ENLACE, fuera.some((e) => ('items' in e ? e.items : [e]).some((x) => esActual(x.href, pathname, search))) && ACTIVO)}
          aria-haspopup="menu" onClick={(ev) => abrirMenu(ev.currentTarget, itemsEntradas(fuera, pathname, search))}>
          <IconoLucide n="ellipsis" />
          Más
          <IconoLucide n="chevron-down" />
        </button>
      )}
      </div>
      {menu.accion && (
        <BotonEnlace href={menu.accion.href} variante="primary" icono={menu.accion.i} className="ml-auto shrink-0">
          {menu.accion.l}
        </BotonEnlace>
      )}
    </Fila>
  );
}
