import { Suspense, lazy, useEffect, useState } from 'react';
import { tomarSeguimiento, type PedidoEco } from './abrir';

const bajarPantalla = () => import('./PantallaEco');
const PantallaEco = lazy(() => bajarPantalla().then((m) => ({ default: m.PantallaEco })));
const Flotante = lazy(() => import('./Flotante').then((m) => ({ default: m.Flotante })));
const AvisosEco = lazy(() => import('./AvisosEco').then((m) => ({ default: m.AvisosEco })));

/**
 * Eco en el marco (eco-1): escucha `eco:asistente` y baja su pantalla la primera vez que se abre. Queda montado, así la
 * conversación sigue al cambiar de pantalla; vive solo en memoria y se va al recargar o al cerrar la sesión.
 * `soloPantalla`: sin su botón ni sus avisos, para el punto de venta (eco-17), donde taparían «Cobrar».
 */
export function Eco({ soloPantalla = false }: { soloPantalla?: boolean }) {
  const [abierto, setAbierto] = useState(false),
    [usado, setUsado] = useState(false),
    [listo, setListo] = useState(false),
    [pedido, setPedido] = useState<PedidoEco | null>(null);
  // Sus avisos (eco-5) esperan a que la pantalla ya esté puesta: no compiten con ella
  useEffect(() => {
    const t = setTimeout(() => setListo(true), 4000);
    return () => clearTimeout(t);
  }, []);
  // eco-20 · Ya quieta la pantalla, baja la de Eco: al tocarla no espera la red y el telón no se come la apertura en el celular
  useEffect(() => {
    if (!listo || soloPantalla) return;
    const t = setTimeout(() => void bajarPantalla().catch(() => undefined), 1500);
    return () => clearTimeout(t);
  }, [listo, soloPantalla]);
  useEffect(() => {
    const al = (e: Event) => {
      const p = (e as CustomEvent<PedidoEco | null>).detail ?? null;
      setPedido(p);
      setUsado(true);
      // Un recorrido va sobre la pantalla del módulo, sin abrir antes la de Eco
      setAbierto(!p?.recorrido);
    };
    window.addEventListener('eco:asistente', al);
    const sigue = tomarSeguimiento();
    if (sigue) { setPedido(sigue); setUsado(true); }
    return () => window.removeEventListener('eco:asistente', al);
  }, []);
  return (
    <>
      {/* Cada parte espera por su cuenta: si bajan juntas, la esfera se borra y suelta el foco mientras llega otra */}
      <Suspense fallback={null}>{usado && <PantallaEco abierto={abierto} onCerrar={() => setAbierto(false)} pedido={pedido} />}</Suspense>
      <Suspense fallback={null}>{!soloPantalla && <Flotante conGlobo={listo && !abierto} />}</Suspense>
      <Suspense fallback={null}>{listo && !abierto && !soloPantalla && <AvisosEco />}</Suspense>
    </>
  );
}
