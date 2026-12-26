import { useEffect, useRef } from 'react';
import { confirmar } from './avisos';

/**
 * Cambios sin guardar en un modal (M3, FRM-005). Toma una foto de `valor` cada vez que el modal se abre (o al llamar a
 * cuando cambia `reinicio`, p. ej. los datos que llegan después) y compara. Con cambios:
 *   - `preguntar` va en el `antesDeCerrar` del Modal (Esc, fondo y la X) y pregunta «¿Descartar los cambios?».
 *   - `cerrarCon(onCerrar)` es lo mismo para el botón «Cancelar».
 *   - Recargar o cerrar la pestaña avisa el navegador.
 */
export function useCambios(valor: unknown, abierto: boolean, reinicio?: unknown, texto = 'Lo que escribiste no se ha guardado.') {
  const foto = useRef<string | null>(null);
  const actual = JSON.stringify(valor);
  const ahora = useRef(actual);
  ahora.current = actual;
  useEffect(() => {
    // Se toma después de que el modal reinicia su formulario al abrir. El reinicio (un setState en el efecto del modal)
    // puede pintarse después del próximo cuadro, así que se espera un cuadro y una tarea más (BTN-02, 26-dic-2026).
    if (!abierto) { foto.current = null; return; }
    let t: ReturnType<typeof setTimeout> | undefined;
    const c = requestAnimationFrame(() => { t = setTimeout(() => { foto.current = ahora.current; }, 0); });
    return () => { cancelAnimationFrame(c); clearTimeout(t); };
  }, [abierto, reinicio]);
  const sucio = abierto && foto.current !== null && foto.current !== actual;
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [sucio]);
  const preguntar = async () => {
    if (!sucio) return true;
    const r = await confirmar({ title: '¿Descartar los cambios?', text: texto,
      confirmButtonText: 'Descartar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' });
    return r.isConfirmed;
  };
  const cerrarCon = (onCerrar: () => void) => () => { void preguntar().then((ok) => ok && onCerrar()); };
  return { sucio, preguntar, cerrarCon };
}
