import { useCallback, useState } from 'react';

/**
 * Favoritos del menú = sidebar.js › setupFavoritos / renderFavs: estrella en cada módulo; los marcados aparecen arriba
 * en «Favoritos», hasta 6, guardados en este navegador (localStorage «crmFavoritos», la misma clave del CRM).
 */
const LS_FAVS = 'crmFavoritos';
export const MAX_FAVS = 6;

const leer = (): string[] => {
  try {
    const a = JSON.parse(localStorage.getItem(LS_FAVS) ?? '[]') as unknown;
    return Array.isArray(a) ? a.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
};

/** Aviso corto propio del menú (.crm-sidebar-aviso), como el aviso() de sidebar.js. */
function aviso(txt: string) {
  const t = document.createElement('div');
  t.className = 'crm-sidebar-aviso';
  t.textContent = txt;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-on'));
  window.setTimeout(() => {
    t.classList.remove('is-on');
    window.setTimeout(() => t.remove(), 300);
  }, 2600);
}

export function useFavoritos() {
  const [favs, setFavs] = useState<string[]>(leer);
  const alternar = useCallback((clave: string) => {
    let lista = leer();
    if (lista.includes(clave)) lista = lista.filter((k) => k !== clave);
    else {
      if (lista.length >= MAX_FAVS) {
        aviso(`Máximo ${MAX_FAVS} favoritos. Quita uno para agregar otro.`);
        return;
      }
      lista.push(clave);
    }
    try {
      localStorage.setItem(LS_FAVS, JSON.stringify(lista));
    } catch {
      /* sin almacenamiento */
    }
    setFavs(lista);
  }, []);
  return { favs, alternar };
}
