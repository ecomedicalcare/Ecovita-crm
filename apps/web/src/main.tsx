import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { Layout } from '@/components/Layout';
import { PaginaLogin } from '@/modulos/login/PaginaLogin';
import { MODULOS } from '@/modulos/registro';
import { Avisos, MenuContextual, iniciarTema } from '@/kit';
import './index.css';

iniciarTema(); // igual que theme-toggle.js del CRM, antes de pintar

const Cargando = () => <p className="p-6 text-texto-suave">Cargando…</p>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PaginaLogin />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              {/* Rutas generadas desde src/modulos/registro.ts, cada una con su permiso */}
              {MODULOS.map(({ clave, ruta, permiso, soloSuperadmin, Pagina }) => (
                <Route key={clave} element={<RequireAuth permiso={permiso} soloSuperadmin={soloSuperadmin} />}>
                  <Route
                    path={ruta}
                    element={
                      <Suspense fallback={<Cargando />}>
                        <Pagina />
                      </Suspense>
                    }
                  />
                </Route>
              ))}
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
