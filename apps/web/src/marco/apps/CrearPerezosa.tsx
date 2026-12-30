import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { fijarUsuarioCrear } from '../crear';

/**
 * La hoja «Crear» se baja la primera vez que se pide (botón + o «Crear» del encabezado), no con la carga inicial
 * (mov-8: así cabe el presupuesto de peso). Esa primera vez se abre sola al llegar.
 */
const HojaCrear = lazy(() => import('./HojaCrear').then((m) => ({ default: m.HojaCrear })));

export function CrearPerezosa() {
  const [pedida, setPedida] = useState(false);
  // El orden de «más usadas» es por usuario desde el arranque (también lo usa Ctrl+K), no solo al abrir la hoja
  const id = useAuth().usuario?.id ?? 0;
  useEffect(() => fijarUsuarioCrear(id), [id]);
  useEffect(() => {
    if (pedida) return;
    const al = () => setPedida(true);
    window.addEventListener('eco:crear', al);
    return () => window.removeEventListener('eco:crear', al);
  }, [pedida]);
  return pedida ? (
    <Suspense fallback={null}>
      <HojaCrear abrirAlMontar />
    </Suspense>
  ) : null;
}
