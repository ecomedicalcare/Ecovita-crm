import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { tienePermiso, type Login2faPendiente, type LoginRequest, type LoginResponse, type PermisoPedido, type UsuarioSesion } from '@ecovita/shared';
import { api, refrescar, tokens } from '@/lib/api';

type Estado = 'cargando' | 'autenticado' | 'anonimo';

interface AuthValor {
  estado: Estado;
  usuario: UsuarioSesion | null;
  entrar: (datos: LoginRequest) => Promise<'ok' | '2fa'>;
  salir: () => Promise<void>;
  puede: (p: PermisoPedido) => boolean;
}

const AuthCtx = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>('cargando');
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);

  const aplicar = useCallback((r: LoginResponse | null) => {
    tokens.set(r?.accessToken ?? null);
    setUsuario(r?.usuario ?? null);
    setEstado(r ? 'autenticado' : 'anonimo');
  }, []);

  // Al abrir la app: intenta recuperar la sesión con la cookie del refresh token.
  useEffect(() => {
    tokens.alExpirar(() => aplicar(null));
    void refrescar().then(aplicar);
  }, [aplicar]);

  // Renueva el access token un minuto antes de que venza.
  useEffect(() => {
    if (estado !== 'autenticado') return;
    const id = window.setInterval(() => void refrescar().then((r) => r && setUsuario(r.usuario)), 14 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [estado]);

  const entrar = useCallback(
    async (datos: LoginRequest) => {
      const r = await api<LoginResponse | Login2faPendiente>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(datos),
      });
      if ('requiere2fa' in r) return '2fa' as const;
      aplicar(r);
      return 'ok' as const;
    },
    [aplicar],
  );

  const salir = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    aplicar(null);
  }, [aplicar]);

  const valor = useMemo<AuthValor>(
    () => ({ estado, usuario, entrar, salir, puede: (p) => !!usuario && tienePermiso(usuario.permisos, usuario.rol, p) }),
    [estado, usuario, entrar, salir],
  );

  return <AuthCtx.Provider value={valor}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return v;
}
