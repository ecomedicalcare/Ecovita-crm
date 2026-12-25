import { useRef } from 'react';

/**
 * true desde la primera vez que `abierto` lo fue (M4 de Nómina, 24-dic-2026). Sirve para montar un modal que baja aparte
 * (`lazy`) solo cuando se abre, y dejarlo montado después para que cierre con su animación.
 */
export function useYaAbierto(abierto: boolean) {
  const ya = useRef(false);
  if (abierto) ya.current = true;
  return ya.current;
}
