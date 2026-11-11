import { useCallback } from 'react';
import type { RespuestaPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { toast } from '@/kit';
import { ErrorApi } from '@/lib/api';

/**
 * Ejecuta una acción del perfil con el mismo resultado para todas: aviso (toast) de éxito o de error, sesión renovada si
 * la API la manda (nombre nuevo, 2FA activada) y, si la cuenta se bloqueó por fallos, salida al login.
 * Devuelve la respuesta (para leer los códigos de respaldo) o null si falló.
 */
export function useAccion(recargar: () => void) {
  const { iniciarSesion } = useAuth();
  return useCallback(
    async (fn: () => Promise<RespuestaPerfil>, silencioso = false): Promise<Extract<RespuestaPerfil, { success: true }> | null> => {
      let r: RespuestaPerfil;
      try {
        r = await fn();
      } catch (e) {
        toast('error', e instanceof ErrorApi ? e.message : 'No se pudo conectar con el servidor.');
        return null;
      }
      if (!r.success) {
        toast('error', r.error);
        if (r.ir) window.setTimeout(() => (window.location.href = r.ir!), 1200);
        return null;
      }
      if (r.sesion) iniciarSesion(r.sesion);
      if (!silencioso) toast('ok', r.mensaje);
      recargar();
      return r;
    },
    [iniciarSesion, recargar],
  );
}
