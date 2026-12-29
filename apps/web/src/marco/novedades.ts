import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';

/**
 * Aviso de Novedades (Carlos, 29-dic-2026: «que cada mejora sea notificada»). Lo último que cada persona vio se guarda
 * en este navegador por usuario (solo una fecha, nada de pacientes); la campana y el menú de la cuenta cuentan lo
 * publicado después. Al abrir /novedades se marca como visto y el aviso se apaga en todas las pestañas.
 */
const CLAVE = (uid: number) => `ecognia:novedades-vistas:${uid}`;
const EVENTO = 'ecognia:novedades-vistas';

export function leerVistas(uid: number): string | null {
  try { return localStorage.getItem(CLAVE(uid)); } catch { return null; }
}

export function marcarVistas(uid: number, fecha: string) {
  try { localStorage.setItem(CLAVE(uid), fecha); } catch { /* sin almacenamiento: el aviso vuelve la próxima vez */ }
  dispatchEvent(new Event(EVENTO));
}

let pedido: Promise<typeof import('@/modulos/novedades/datos')> | null = null;
/** El trozo con las novedades se pide una sola vez y aparte del arranque. */
export const cargarNovedades = () => (pedido ??= import('@/modulos/novedades/datos'));

/** Cuántas novedades no ha visto la persona conectada (0 mientras carga). */
export function useNovedadesNuevas(): number {
  const uid = useAuth().usuario?.id;
  const [nuevas, setNuevas] = useState(0);
  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    const contar = () => void cargarNovedades().then((m) => { if (vivo) setNuevas(m.nuevasDesde(leerVistas(uid))); }).catch(() => undefined);
    // Después del arranque: no compite con la pantalla que se está abriendo
    const t = window.setTimeout(contar, pedido ? 0 : 2500);
    const otraPestana = (e: StorageEvent) => { if (e.key === CLAVE(uid)) contar(); };
    addEventListener(EVENTO, contar);
    addEventListener('storage', otraPestana);
    return () => { vivo = false; clearTimeout(t); removeEventListener(EVENTO, contar); removeEventListener('storage', otraPestana); };
  }, [uid]);
  return nuevas;
}
