import { useEffect, useRef, useState } from 'react';
import { toast } from '@/kit';
import { api } from '@/lib/api';
import { confirmacion } from '@/lib/confirmacion';
import { PedirPassword } from '@/modulos/perfil/PedirPassword';

type Respuesta = { success: true; pase: string } | { success: false; error: string; ir?: string };

/** La ventana de «confirma que eres tú» de las acciones delicadas. La abre `lib/api.ts` y, al confirmar, sigue lo que se pidió. */
export function ConfirmarIdentidad() {
  const [abierto, setAbierto] = useState(false);
  const resolver = useRef<((p: string | null) => void) | null>(null);
  const cerrar = (p: string | null) => { setAbierto(false); resolver.current?.(p); resolver.current = null; };
  useEffect(() => {
    confirmacion.registrar(() => new Promise((ok) => { resolver.current = ok; setAbierto(true); }));
    return () => { confirmacion.registrar(null); resolver.current?.(null); };
  }, []);
  return (
    <PedirPassword
      abierto={abierto}
      titulo="Confirma que eres tú"
      detalle="Es una acción delicada. Escribe tu contraseña para seguir; no se te volverá a pedir en 10 minutos."
      boton="Confirmar"
      onCerrar={() => cerrar(null)}
      onConfirmar={async (password) => {
        try {
          const r = await api<Respuesta>('/api/perfil/confirmar', { method: 'POST', body: JSON.stringify({ password }) });
          if (r.success) return cerrar(r.pase);
          toast('error', r.error);
          if (r.ir) window.setTimeout(() => (window.location.href = r.ir!), 1200);
        } catch (e) { toast('error', (e as Error).message); }
      }}
    />
  );
}
