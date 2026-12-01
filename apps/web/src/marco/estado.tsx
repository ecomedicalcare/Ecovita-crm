import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Estado del menú lateral = sidebar.js (loadSidebarState, botón #sidebarPin, toggleSidebar, closeSidebar,
 * adjustForDevice): fijado / colapsado en escritorio (localStorage «sidebarPinned» y «sidebarCollapsed», las mismas
 * claves del CRM) y panel que se abre encima en celular (< 768 px). El header (kit-3c) y los atajos usan este contexto.
 */
const LS_FIJADO = 'sidebarPinned';
const LS_COLAPSADO = 'sidebarCollapsed';
const esMovil = () => window.innerWidth < 768;
const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento */
  }
};

interface EstadoBarra {
  movil: boolean;
  fijado: boolean;
  abierto: boolean;
  /** Clases del <aside> como las deja sidebar.js. */
  clases: { pinned: boolean; collapsed: boolean; open: boolean };
  /** Cambia cada vez que el menú cambia de ancho (= evento «sidebarStateChanged»). */
  version: number;
  /** Clic en #sidebarPin: en celular abre/cierra el panel; en escritorio fija o suelta el menú. */
  alternarFijado: () => void;
  alternarPanel: () => void;
  cerrar: () => void;
}

const Ctx = createContext<EstadoBarra | null>(null);

export function ProveedorBarra({ children }: { children: ReactNode }) {
  const [movil, setMovil] = useState(esMovil);
  const [fijado, setFijado] = useState(() => leer(LS_FIJADO) === 'true');
  const [abierto, setAbierto] = useState(false);
  const [version, setVersion] = useState(0);

  // adjustForDevice (con el mismo retardo de 250 ms): al volver a escritorio se cierra el panel y vuelve lo guardado
  useEffect(() => {
    let t = 0;
    const alCambiar = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        const m = esMovil();
        setMovil((antes) => {
          if (antes && !m) {
            setAbierto(false);
            setFijado(leer(LS_FIJADO) === 'true');
          }
          return m;
        });
        setVersion((v) => v + 1);
      }, 250);
    };
    window.addEventListener('resize', alCambiar);
    return () => {
      window.removeEventListener('resize', alCambiar);
      window.clearTimeout(t);
    };
  }, []);

  // body.crm-sidebar-abierto mientras el panel está abierto en celular (bloquea el scroll de atrás)
  useEffect(() => {
    document.body.classList.toggle('crm-sidebar-abierto', abierto && movil);
    document.body.style.overflow = abierto && movil ? 'hidden' : '';
    return () => {
      document.body.classList.remove('crm-sidebar-abierto');
      document.body.style.overflow = '';
    };
  }, [abierto, movil]);

  const alternarPanel = useCallback(() => {
    setAbierto((a) => !a);
    setVersion((v) => v + 1);
  }, []);
  const cerrar = useCallback(() => setAbierto(false), []);
  const alternarFijado = useCallback(() => {
    if (esMovil()) {
      alternarPanel();
      return;
    }
    setFijado((f) => {
      guardar(LS_FIJADO, String(!f));
      guardar(LS_COLAPSADO, String(f));
      return !f;
    });
    setVersion((v) => v + 1);
  }, [alternarPanel]);

  const valor = useMemo<EstadoBarra>(
    () => ({
      movil,
      fijado,
      abierto,
      clases: { pinned: !movil && fijado, collapsed: !abierto && (movil || !fijado), open: abierto },
      version,
      alternarFijado,
      alternarPanel,
      cerrar,
    }),
    [movil, fijado, abierto, version, alternarFijado, alternarPanel, cerrar],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useBarra(): EstadoBarra {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBarra() va dentro de <ProveedorBarra>');
  return v;
}
