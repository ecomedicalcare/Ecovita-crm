import { useSyncExternalStore } from 'react';

/**
 * ¿Se cumple esta media query? Se actualiza sola al girar o cambiar el tamaño. Sirve para lo que el CSS no alcanza, como
 * un texto de ayuda (placeholder) más corto en pantallas angostas (revisión impecable de la Agenda, Carlos, 2-dic-2026).
 */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia?.(query);
      m?.addEventListener('change', avisar);
      return () => m?.removeEventListener('change', avisar);
    },
    () => !!window.matchMedia?.(query).matches,
    () => false,
  );
}

/** Pantalla angosta (celular): menos de 40rem. */
export const useAngosto = () => useMedia('(width < 40rem)');
