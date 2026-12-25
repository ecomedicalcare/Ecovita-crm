import { useCallback, useEffect, useRef, useState } from 'react';
import SignaturePad from 'signature_pad';

/** SignaturePad sobre un lienzo que se ajusta a su caja (y conserva el trazo al cambiar de tamaño), como DlfPad / DlfKiosco. */
export function usePad(activo: boolean, o: { min: number; max: number; color: string; alto?: (ancho: number) => number; alTerminar?: (png: string) => void }) {
  // El lienzo avisa cuando se monta: dentro de un Modal aparece unos cuadros después de `activo` y con un ref normal el
  // pad no llegaba a iniciarse (la firma del paciente no dibujaba nada).
  const [cv, ref] = useState<HTMLCanvasElement | null>(null), pad = useRef<SignaturePad | null>(null);
  const [vacio, setVacio] = useState(true);
  const terminar = useRef(o.alTerminar);
  useEffect(() => { terminar.current = o.alTerminar; });
  const iniciar = useCallback(() => {
    if (!cv?.parentElement) return;
    const datos = pad.current && !pad.current.isEmpty() ? pad.current.toData() : null;
    const ratio = Math.max(window.devicePixelRatio || 1, 1), r = cv.parentElement.getBoundingClientRect();
    if (r.width < 10) return;
    const alto = o.alto ? o.alto(r.width) : r.height;
    cv.width = Math.floor(r.width * ratio); cv.height = Math.floor(alto * ratio);
    cv.style.width = '100%'; cv.style.height = `${alto}px`;
    cv.getContext('2d')!.scale(ratio, ratio);
    pad.current?.off();
    const p = new SignaturePad(cv, { minWidth: o.min, maxWidth: o.max, throttle: 8, penColor: o.color, backgroundColor: 'rgba(0,0,0,0)' });
    p.addEventListener('beginStroke', () => { cv.parentElement?.classList.add('is-signed'); setVacio(false); });
    // También cuando el trazo se suelta fuera del recuadro (el pad escucha en la ventana)
    p.addEventListener('endStroke', () => { setVacio(p.isEmpty()); terminar.current?.(p.isEmpty() ? '' : p.toDataURL('image/png')); });
    if (datos) { p.fromData(datos); cv.parentElement.classList.add('is-signed'); }
    pad.current = p; setVacio(p.isEmpty());
  }, [cv, o.min, o.max, o.color, o.alto]);
  useEffect(() => {
    if (!activo || !cv) return;
    const raf = requestAnimationFrame(iniciar);
    window.addEventListener('resize', iniciar);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', iniciar); };
  }, [activo, cv, iniciar]);
  // Al desmontarse el lienzo (se cerró el modal) el trazo se olvida: la próxima firma empieza en blanco
  useEffect(() => () => { pad.current?.off(); pad.current = null; }, [cv]);
  const limpiar = () => { pad.current?.clear(); cv?.parentElement?.classList.remove('is-signed'); setVacio(true); };
  const imagen = () => (pad.current && !pad.current.isEmpty() ? pad.current.toDataURL('image/png') : '');
  return { ref, vacio, limpiar, imagen };
}
