import { useEffect, useState } from 'react';
import { Icono } from '@/kit';

/**
 * «Sin conexión» (Carlos, 5-dic-2026): reemplaza el chip «En línea» del pie, que se pintaba siempre. Solo aparece cuando
 * el navegador pierde la red, y se va solo al volver.
 */
export function SinConexion() {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  useEffect(() => {
    const si = () => setEnLinea(true);
    const no = () => setEnLinea(false);
    window.addEventListener('online', si);
    window.addEventListener('offline', no);
    return () => {
      window.removeEventListener('online', si);
      window.removeEventListener('offline', no);
    };
  }, []);
  if (enLinea) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-900 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-aviso/30 bg-popover px-3.5 py-2 text-sm text-foreground shadow-lg max-sm:bottom-3.5 print:hidden [&_.crm-ico]:size-4 [&_.crm-ico]:text-aviso"
    >
      <Icono n="cloud-off" />
      Sin conexión. Revisa la red antes de guardar.
    </div>
  );
}
