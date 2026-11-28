import { useCallback, useEffect, useState } from 'react';

/**
 * Vista 2D / 3D de una gráfica, recordada por gráfica en el navegador (plan §2: arranca en 2D y se recuerda la elección).
 * La clave la arma quien la usa con el id del usuario (`dash:${usuario.id}:citas`), así cada persona guarda la suya.
 * Con «reducir movimiento» el 3D se dibuja igual, pero sin crecer ni girar (lo resuelve el CSS).
 */
export type Vista = '2d' | '3d';
const PREFIJO = 'ck-vista3d:';

const leer = (clave: string): Vista => {
  try { return localStorage.getItem(PREFIJO + clave) === '3d' ? '3d' : '2d'; } catch { return '2d'; }
};

export function useVista3D(clave: string): [Vista, (v: Vista) => void, boolean, () => void] {
  const [vista, setVista] = useState<Vista>(() => leer(clave));
  const [giro, setGiro] = useState(false);
  useEffect(() => setVista(leer(clave)), [clave]);
  const poner = useCallback((v: Vista) => {
    setVista(v);
    try { localStorage.setItem(PREFIJO + clave, v); } catch { /* sin almacenamiento: no se recuerda */ }
  }, [clave]);
  const girar = useCallback(() => setGiro((g) => !g), []);
  return [vista, poner, giro, girar];
}
