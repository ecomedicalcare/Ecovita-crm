import { Suspense, lazy, useEffect, useState } from 'react';

const PantallaEco = lazy(() => import('./PantallaEco').then((m) => ({ default: m.PantallaEco })));
const AvisosEco = lazy(() => import('./AvisosEco').then((m) => ({ default: m.AvisosEco })));

/**
 * Eco en el marco (eco-1): escucha `eco:asistente` y baja su pantalla la primera vez que se abre. Queda montado, así la
 * conversación sigue al cambiar de pantalla; vive solo en memoria y se va al recargar o al cerrar la sesión.
 */
export function Eco() {
  const [abierto, setAbierto] = useState(false),
    [usado, setUsado] = useState(false),
    [listo, setListo] = useState(false);
  // Sus avisos (eco-5) esperan a que la pantalla ya esté puesta: no compiten con ella
  useEffect(() => {
    const t = setTimeout(() => setListo(true), 4000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const al = () => {
      setUsado(true);
      setAbierto(true);
    };
    window.addEventListener('eco:asistente', al);
    return () => window.removeEventListener('eco:asistente', al);
  }, []);
  return (
    <Suspense fallback={null}>
      {usado && <PantallaEco abierto={abierto} onCerrar={() => setAbierto(false)} />}
      {listo && !abierto && <AvisosEco />}
    </Suspense>
  );
}
