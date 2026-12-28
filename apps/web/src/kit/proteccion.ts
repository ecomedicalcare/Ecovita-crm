import { useEffect, useRef } from 'react';
import { preguntarDescartar } from './descartar';

/**
 * Protección de lo escrito en Modal y Panel del kit (CMP-001, CMP-003; auditoría del 27-dic-2026). Antes, 110 de 146
 * modales se cerraban con Esc, el fondo o la ✕ y perdían lo escrito sin preguntar si el módulo no pasaba `antesDeCerrar`.
 * Ahora el kit escucha lo que la persona escribe dentro de la ventana (eventos `input` y `change` hechos por ella, no
 * los que pone el código al cargar datos) y, si escribió algo, pregunta «¿Descartar los cambios?» antes de cerrar.
 *   - Si el módulo pasa su propio `antesDeCerrar` (con `useCambios`, que compara de verdad), manda el del módulo.
 *   - `sinAviso` lo apaga para buscadores y ventanas de solo filtrar; `data-sin-aviso` en un campo lo deja fuera, y
 *     también los `type="search"`.
 *   - Guardar cierra con `onCerrar` directo y no pregunta.
 */
export function useProteccion(
  caja: HTMLElement | null,
  abierto: boolean,
  antesDeCerrar?: () => boolean | Promise<boolean>,
  sinAviso?: boolean,
) {
  const tocado = useRef(false);
  useEffect(() => {
    if (!abierto) tocado.current = false;
  }, [abierto]);
  useEffect(() => {
    if (!caja || antesDeCerrar || sinAviso) return;
    const marcar = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (!e.isTrusted || !t || t.closest('[data-sin-aviso]') || (t as HTMLInputElement).type === 'search') return;
      tocado.current = true;
    };
    caja.addEventListener('input', marcar, true);
    caja.addEventListener('change', marcar, true);
    return () => {
      caja.removeEventListener('input', marcar, true);
      caja.removeEventListener('change', marcar, true);
    };
  }, [caja, antesDeCerrar, sinAviso]);
  return async (): Promise<boolean> => {
    if (antesDeCerrar) return antesDeCerrar();
    if (sinAviso || !tocado.current) return true;
    const ok = await preguntarDescartar();
    if (ok) tocado.current = false;
    return ok;
  };
}
