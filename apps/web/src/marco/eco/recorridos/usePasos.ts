import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ClaveRecorrido, Paso } from '@ecovita/shared';
import type { Recorrido } from '.';
import { seguirAlLlegar } from '../abrir';
import { buscar } from './buscar';

const CADA = 200, TOPE = 9000;
const cargando = () => !!document.querySelector('main [aria-busy="true"], main [data-slot="skeleton"], main .animate-pulse');
/** Una ventana del módulo por delante (la de «¿Descartar los cambios?»). */
const pregunta = () => !!document.querySelector('[role=alertdialog]');

/**
 * eco-3 · Abre la pantalla del módulo, espera a que cargue y se queda con los pasos que esta persona ve ahí. `aMedias`: la
 * pantalla no terminó de cargar. Si la persona se va (atrás del navegador, «Seguir editando»), el recorrido se cierra.
 */
export function usePasos(r: Recorrido, salir: () => void) {
  const navegar = useNavigate(), { pathname } = useLocation();
  const [hallado, setHallado] = useState<{ pasos: readonly Paso[]; aMedias: boolean } | null>(null);
  const salio = useRef(false), estuvo = useRef(false), irse = useRef(salir);
  irse.current = salir;
  // Algún módulo lleva solo a su ficha (Médicos, al propio médico): cuenta igual como haber llegado
  const esSuya = (p: string) => !r.ruta || p === r.ruta || (r.ruta !== '/' && salio.current && p.startsWith(`${r.ruta}/`));
  const llego = esSuya(pathname);
  // Comunicación tiene varias secciones en la misma ruta y su recorrido es el de la bandeja: desde Canales o Recepcionista, va a ella
  useEffect(() => { salio.current = true; if (llego) { if (r.clave === 'conversaciones' && location.search.includes('s=')) navegar(r.ruta!); return; } if ((r.ruta === '/pos') !== (pathname === '/pos')) seguirAlLlegar(r.clave as ClaveRecorrido); navegar(r.ruta!); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (llego) { estuvo.current = true; return; }
    if (estuvo.current) return irse.current();
    let vio = false, sin = 0;
    const t0 = Date.now(), id = setInterval(() => {
      if (pregunta()) { vio = true; sin = 0; return; }
      if (vio && !esSuya(location.pathname) && ++sin >= 3) { clearInterval(id); irse.current(); }
      else if (!vio && Date.now() - t0 > TOPE) { clearInterval(id); setHallado({ pasos: [], aMedias: true }); }
    }, CADA);
    return () => clearInterval(id);
  }, [llego]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!llego || hallado) return;
    const t0 = Date.now();
    let antes = -1, iguales = 0;
    const id = setInterval(() => {
      const pasos = r.pasos.filter(([b]) => buscar(b, r.clave === 'general')), va = Date.now() - t0, carga = cargando();
      iguales = pasos.length === antes && !carga ? iguales + 1 : 0;
      antes = pasos.length;
      // Lista cuando están todos, o cuando ya cargó y dejó de aparecer lo que falta
      if (pasos.length === r.pasos.length || (pasos.length > 0 && iguales >= 6 && va > 1500) || va > TOPE) {
        clearInterval(id);
        setHallado({ pasos, aMedias: pasos.length < r.pasos.length && (carga || !pasos.length || !!buscar('button:Reintentar')) });
      }
    }, CADA);
    return () => clearInterval(id);
  }, [llego, hallado, r]);
  return hallado;
}
