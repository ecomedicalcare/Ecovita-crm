import { Suspense, lazy, useEffect, useState } from 'react';

const PantallaEco = lazy(() => import('./PantallaEco').then((m) => ({ default: m.PantallaEco })));

/**
 * Eco en el marco (eco-1): escucha `eco:asistente` y baja su pantalla la primera vez que se abre. Queda montado, así la
 * conversación sigue al cambiar de pantalla; vive solo en memoria y se va al recargar o al cerrar la sesión.
 */
export function Eco() {
  const [abierto, setAbierto] = useState(false),
    [usado, setUsado] = useState(false);
  useEffect(() => {
    const al = () => {
      setUsado(true);
      setAbierto(true);
    };
    window.addEventListener('eco:asistente', al);
    return () => window.removeEventListener('eco:asistente', al);
  }, []);
  if (!usado) return null;
  return (
    <Suspense fallback={null}>
      <PantallaEco abierto={abierto} onCerrar={() => setAbierto(false)} />
    </Suspense>
  );
}
