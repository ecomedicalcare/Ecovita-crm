import { Suspense, lazy, useEffect, useState } from 'react';
import type { PedidoEco } from './abrir';

const PantallaEco = lazy(() => import('./PantallaEco').then((m) => ({ default: m.PantallaEco })));
const Flotante = lazy(() => import('./Flotante').then((m) => ({ default: m.Flotante })));
const AvisosEco = lazy(() => import('./AvisosEco').then((m) => ({ default: m.AvisosEco })));

/**
 * Eco en el marco (eco-1): escucha `eco:asistente` y baja su pantalla la primera vez que se abre. Queda montado, así la
 * conversación sigue al cambiar de pantalla; vive solo en memoria y se va al recargar o al cerrar la sesión.
 */
export function Eco() {
  const [abierto, setAbierto] = useState(false),
    [usado, setUsado] = useState(false),
    [listo, setListo] = useState(false),
    [pedido, setPedido] = useState<PedidoEco | null>(null);
  // Sus avisos (eco-5) esperan a que la pantalla ya esté puesta: no compiten con ella
  useEffect(() => {
    const t = setTimeout(() => setListo(true), 4000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const al = (e: Event) => {
      const p = (e as CustomEvent<PedidoEco | null>).detail ?? null;
      setPedido(p);
      setUsado(true);
      // Un recorrido va sobre la pantalla del módulo, sin abrir antes la de Eco
      setAbierto(!p?.recorrido);
    };
    window.addEventListener('eco:asistente', al);
    return () => window.removeEventListener('eco:asistente', al);
  }, []);
  return (
    <>
      {/* Cada parte espera por su cuenta: si bajan juntas, la esfera se borra y suelta el foco mientras llega otra */}
      <Suspense fallback={null}>{usado && <PantallaEco abierto={abierto} onCerrar={() => setAbierto(false)} pedido={pedido} />}</Suspense>
      <Suspense fallback={null}><Flotante conGlobo={listo && !abierto} /></Suspense>
      <Suspense fallback={null}>{listo && !abierto && <AvisosEco />}</Suspense>
    </>
  );
}
