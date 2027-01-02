import { limpiarConsultas, limpiarVistas } from '@/lib/consulta';
import { telonCerrar } from '@/lib/telon';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { tienePermiso, type LoginResponse, type PermisoPedido, type UsuarioSesion } from '@ecovita/shared';
import { dosPasos } from '@/lib/dosPasos';
import { api, refrescar, refrescoFalloPorRed, refrescoInicial, tokens, urlApi } from '@/lib/api';

type Estado = 'cargando' | 'autenticado' | 'anonimo';
/** Por qué terminó la sesión: el login lo muestra con su aviso (?ok=logout / ?error=sesion_expirada / ?error=logout_sin_confirmar). */
export type Salida = 'logout' | 'logout_sin_confirmar' | 'sesion_expirada' | null;

/**
 * SEG-L-003 (auditoría 27-dic-2026): si «Cerrar sesión» fallaba (sin internet, error del servidor), la pantalla decía
 * «Sesión cerrada» y la cookie seguía viva en el servidor. Se intenta dos veces; si no responde, se deja un último aviso
 * con sendBeacon (el navegador lo entrega aunque la página cambie) y el login dice que no se pudo confirmar.
 */
async function cerrarEnServidor(): Promise<boolean> {
  for (let i = 0; i < 2; i++) {
    try { await api('/api/auth/logout', { method: 'POST' }); return true; } catch { /* se reintenta */ }
  }
  try { navigator.sendBeacon?.(urlApi('/api/auth/logout')); } catch { /* sin beacon */ }
  return false;
}

interface AuthValor {
  estado: Estado;
  usuario: UsuarioSesion | null;
  salida: Salida;
  /** Aplica la sesión que devolvió el login o el segundo paso (el refresh token ya quedó en la cookie). */
  iniciarSesion: (r: LoginResponse) => void;
  salir: () => Promise<void>;
  puede: (p: PermisoPedido) => boolean;
}

const AuthCtx = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>('cargando');
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [salida, setSalida] = useState<Salida>(null);

  const aplicar = useCallback((r: LoginResponse | null, motivo: Salida = null) => {
    if (!r) (limpiarConsultas(), limpiarVistas()); // los datos de una sesión nunca quedan para la siguiente
    // Dónde puso cada quien la esfera de Eco y si calló su globito son suyos, no de la próxima persona en este equipo
    if (!r) try { for (const k of ['eco-globo-callado', 'eco-sitio']) localStorage.removeItem(k); } catch { /* sin almacenamiento */ }
    dosPasos.poner(r?.usuario?.pasos?.dosPasos);
    tokens.set(r?.accessToken ?? null);
    setUsuario(r?.usuario ?? null);
    setEstado(r ? 'autenticado' : 'anonimo');
    setSalida(r ? null : motivo);
  }, []);

  // Al abrir la app: intenta recuperar la sesión con la cookie del refresh token.
  useEffect(() => {
    tokens.alExpirar(() => aplicar(null, 'sesion_expirada'));
    void refrescoInicial().then((r) => aplicar(r));
  }, [aplicar]);

  // Renueva el access token un minuto antes de que venza. Si ya no se puede (inactividad, tope de horas, cuenta
  // desactivada o sesión cerrada desde otro lado), la sesión termina y el login lo avisa.
  useEffect(() => {
    if (estado !== 'autenticado') return;
    // Un corte de red o un error del servidor no cierra la sesión: se reintenta a los 15, 30, 60… s (hasta 5 veces, antes de
    // que venza el access token). Solo el rechazo del servidor (401/403) la termina. Auditoría etapa 1 #4.
    let espera = 0;
    const renovar = (intento = 0): void => void refrescar().then((r) => {
      if (r) return setUsuario(r.usuario);
      if (refrescoFalloPorRed() && intento < 5) { espera = window.setTimeout(() => renovar(intento + 1), 15_000 * 2 ** intento); return; }
      aplicar(null, 'sesion_expirada');
    });
    const id = window.setInterval(() => renovar(), 14 * 60 * 1000);
    return () => { window.clearInterval(id); window.clearTimeout(espera); };
  }, [estado, aplicar]);

  const iniciarSesion = useCallback((r: LoginResponse) => aplicar(r), [aplicar]);

  const salir = useCallback(async () => {
    // El telón se cierra sobre el logo del menú mientras el servidor cierra la sesión
    const [, cerrada] = await Promise.all([telonCerrar('.crm-sidebar-logo', true), cerrarEnServidor()]);
    aplicar(null, cerrada ? 'logout' : 'logout_sin_confirmar');
  }, [aplicar]);

  const valor = useMemo<AuthValor>(
    () => ({ estado, usuario, salida, iniciarSesion, salir, puede: (p) => !!usuario && tienePermiso(usuario.permisos, usuario.rol, p) }),
    [estado, usuario, salida, iniciarSesion, salir],
  );

  return <AuthCtx.Provider value={valor}>{children}</AuthCtx.Provider>;
}

/** Hasta saber si hay sesión no se dibuja ninguna pantalla: ese instante lo cubre el telón de marca (index.html). */
export function EsperaSesion({ children }: { children: ReactNode }) {
  const v = useContext(AuthCtx);
  return v?.estado === 'cargando' ? null : <>{children}</>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return v;
}
