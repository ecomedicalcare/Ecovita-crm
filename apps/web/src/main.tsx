import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { FinDeNavegacion, Marco } from '@/marco/Marco';
import { PaginaPendiente } from '@/marco/PaginaPendiente';
import { prepintarMarco } from '@/marco/prepintado';
import { PaginaLogin } from '@/modulos/login/PaginaLogin';
import { MODULOS } from '@/modulos/registro';
import { Avisos, MenuContextual, iniciarTema } from '@/kit';
import './index.css';

iniciarTema(); // igual que theme-toggle.js del CRM, antes de pintar
prepintarMarco(); // preferencias de «Personalizar», corriente de fondo y menú sin animación al cargar (sidebar.php)

const Cargando = () => <p className="p-6 text-texto-suave">Cargando…</p>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PaginaLogin />} />
          <Route element={<RequireAuth />}>
            <Route element={<Marco />}>
              {/* Rutas generadas desde src/modulos/registro.ts, cada una con su permiso */}
              {MODULOS.map(({ clave, ruta, permiso, soloSuperadmin, Pagina }) => (
                <Route key={clave} element={<RequireAuth permiso={permiso} soloSuperadmin={soloSuperadmin} />}>
                  <Route
                    path={ruta}
                    element={
                      <Suspense fallback={<Cargando />}>
                        <Pagina />
                        <FinDeNavegacion />
                      </Suspense>
                    }
                  />
                </Route>
              ))}
              {/* Módulos del menú que aún no se migraron: aviso con el enlace al CRM actual */}
              <Route path="*" element={<><PaginaPendiente /><FinDeNavegacion /></>} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Avisos />
      <MenuContextual />
    </AuthProvider>
  </StrictMode>,
);
