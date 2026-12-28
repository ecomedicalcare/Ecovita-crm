import { useCallback, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';

/**
 * eco-15 (Carlos, 27-dic-2026: «que siempre hable; si no quiero escucharlo, le doy al icono del sonido») · La voz empieza encendida.
 * Apagarla se recuerda en este equipo y solo para esa persona. «Silenciar la voz» (eco-12) vale en todos sus equipos.
 */
const llave = (uid: number) => `eco-voz-apagada.${uid}`;
export const vozApagada = (uid: number): boolean => { try { return localStorage.getItem(llave(uid)) === '1'; } catch { return false; } };

export function useVozEncendida(): [boolean, (si: boolean) => void] {
  const uid = useAuth().usuario?.id ?? 0, [si, setSi] = useState(() => !vozApagada(uid));
  const poner = useCallback((v: boolean) => {
    setSi(v);
    try { if (v) localStorage.removeItem(llave(uid)); else localStorage.setItem(llave(uid), '1'); } catch { /* sin almacenamiento: vale hasta recargar */ }
  }, [uid]);
  return [si, poner];
}
