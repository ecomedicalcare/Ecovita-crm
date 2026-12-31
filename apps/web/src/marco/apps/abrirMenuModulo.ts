import { abrirMenu } from '@/kit';
import { SECCIONES, moduloPorClave, puedeAlguno, puedeVer, type Acceso, type ModuloCrm } from '../catalogo';
import { areaDe } from './areaDe';
import { itemsEntradas, itemsVecinos } from './itemsMenu';
import { menuDe } from './menuPropio';

/**
 * Celular (map-4): el título del módulo abre su menú (acción principal, secciones, Informes y Configuración) y debajo los
 * módulos vecinos del área. Se carga al tocar el título, para no pesar en la primera carga.
 */
export function abrirMenuModulo(btn: HTMLElement, actual: ModuloCrm, acceso: Acceso) {
  const menu = menuDe(actual.k, (p) => puedeAlguno(p, acceso));
  if (!menu) return;
  const { pathname, search } = window.location;
  const area = areaDe(actual.k, { secciones: SECCIONES, porClave: moduloPorClave, ver: (m) => puedeVer(m, acceso), verSub: (x) => puedeAlguno(x.p, acceso) });
  const vecinos = itemsVecinos(area, pathname, menu.entradas).filter((x) => x && x !== '-' && !x.actual);
  const accion = menu.accion ? [{ txt: menu.accion.l, ico: menu.accion.i, href: menu.accion.href }, '-' as const] : [];
  abrirMenu(btn, [...accion, ...itemsEntradas(menu.entradas, pathname, search), ...(vecinos.length ? ['-' as const, ...vecinos] : [])]);
}
