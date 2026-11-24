import { useEffect, useState } from 'react';
import { MENU_DEF, type MenuPz, type SeccionMenu, type SubmenuMenu } from '@ecovita/shared';
import { SECCIONES, slugGrupo } from '../catalogo';
import { leerPreferencias } from '../prepintado';

/**
 * «Orden y visibilidad del menú» (ejemplo de Carlos): cada sección con sus elementos en el orden que la persona eligió,
 * sin los ocultos, y con los subelementos que sacó «al menú principal» justo después de su submenú. Un submenú sin nada
 * visible desaparece. Las secciones conservan su lugar; la Configuración y Personalizar no se pueden ocultar.
 */
export const claveSeccion = (s: SeccionMenu, i: number) => (s.t ? slugGrupo(s.t) : `s${i}`);
export const idItem = (it: string | SubmenuMenu) => (typeof it === 'string' ? it : it.sub);
export const NO_OCULTAR = ['configuracion', 'dashboard'];
const ordenar = <T,>(xs: T[], id: (x: T) => string, orden?: string[]) => (!orden?.length ? xs
  : [...xs].sort((a, b) => { const ia = orden.indexOf(id(a)), ib = orden.indexOf(id(b)); return (ia < 0 ? 1e4 : ia) - (ib < 0 ? 1e4 : ib); }));

export function menuPersonal(secciones: readonly SeccionMenu[], m: MenuPz = MENU_DEF): SeccionMenu[] {
  const oculto = (k: string) => m.ocultos.includes(k) && !NO_OCULTAR.includes(k);
  return secciones.map((s, i) => {
    const items: (string | SubmenuMenu)[] = [];
    for (const it of s.items) {
      if (typeof it === 'string') { items.push(it); continue; }
      const fuera = it.items.filter((k) => m.principal.includes(k));
      items.push({ ...it, items: ordenar(it.items.filter((k) => !fuera.includes(k)), (k) => k, m.orden[`sub-${it.sub}`]) });
      items.push(...fuera);
    }
    const vis = ordenar(items, idItem, m.orden[claveSeccion(s, i)])
      .map((it) => (typeof it === 'string' ? it : { ...it, items: it.items.filter((k) => !oculto(k)) }))
      .filter((it) => (typeof it === 'string' ? !oculto(it) : !oculto(it.sub) && it.items.length > 0));
    return { ...s, items: vis };
  });
}

/** Las secciones del menú con las preferencias de la persona; se actualiza en vivo al cambiarlas en Personalizar. */
export function useSeccionesMenu(): SeccionMenu[] {
  const [m, setM] = useState<MenuPz | undefined>(() => leerPreferencias().menu);
  useEffect(() => {
    const al = (e: Event) => setM((e as CustomEvent<{ menu?: MenuPz }>).detail?.menu ?? leerPreferencias().menu);
    window.addEventListener('crm:preferencias', al);
    return () => window.removeEventListener('crm:preferencias', al);
  }, []);
  return menuPersonal(SECCIONES, m ?? MENU_DEF);
}
