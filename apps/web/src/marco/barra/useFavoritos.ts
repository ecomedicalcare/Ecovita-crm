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

/** Aviso corto propio del menú, como el aviso() de sidebar.js (estilos con Tailwind, fase B3). */
const AVISO =
  'crm-sidebar-aviso fixed bottom-5.5 left-1/2 z-10000 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background shadow-burbuja transition duration-200 motion-reduce:transition-none dark:bg-card dark:text-foreground dark:ring-1 dark:ring-white/8';
const FUERA = 'translate-y-2.5 opacity-0';
function aviso(txt: string) {
  const t = document.createElement('div');
  t.className = `${AVISO} ${FUERA}`;
  t.textContent = txt;
  document.body.appendChild(t);
  requestAnimationFrame(() => (t.className = `${AVISO} translate-y-0 opacity-100`));
  window.setTimeout(() => {
    t.className = `${AVISO} ${FUERA}`;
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
