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

/**
 * Menú propio del módulo en la vista aplicaciones (map-4; maqueta aprobada por Carlos el 31-dic-2026): botón de todas las
 * aplicaciones, «Nombre ▾» con los módulos vecinos del área, las secciones del módulo (un grupo abre su lista), Informes y
 * Configuración, y la acción principal a la derecha. Solo en tablet y escritorio; en el celular lo abre el título.
 */
export function MenuPropioBarra({ actual, menu, area }: { actual: ModuloCrm; menu: MenuPropio; area: AreaBarra | null }) {
  const { pathname, search } = useLocation();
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
        <span className="flex shrink-0 items-center gap-2 px-3 text-sm font-semibold text-foreground">
          <IconoApp clave={actual.k} icono={actual.i} chico />
          {nombre}
        </span>
      )}
      <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border" />
      {menu.entradas.map((e) => {
        if (!('items' in e)) {
          const activo = esActual(e.href, pathname, search);
          return (
            <Link key={e.href} to={e.href} className={cn(ENLACE, activo && ACTIVO)} aria-current={activo ? 'page' : undefined}>
              <IconoLucide n={e.i} />
              {e.l}
            </Link>
          );
        }
        const activo = e.items.some((x) => esActual(x.href, pathname, search));
        return (
          <button key={e.l} type="button" className={cn(ENLACE, activo && ACTIVO)} aria-haspopup="menu" onClick={(ev) => abrirMenu(ev.currentTarget, itemsEntradas(e.items, pathname, search))}>
            <IconoLucide n={e.i} />
            {e.l}
            <IconoLucide n="chevron-down" />
          </button>
        );
      })}
      {menu.accion && (
        <BotonEnlace href={menu.accion.href} variante="primary" icono={menu.accion.i} className="ml-auto shrink-0">
          {menu.accion.l}
        </BotonEnlace>
      )}
    </Fila>
  );
}
