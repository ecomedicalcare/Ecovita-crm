import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { FinDeNavegacion, Marco } from '@/marco/Marco';
import { PaginaPendiente } from '@/marco/PaginaPendiente';
import { prepintarMarco } from '@/marco/prepintado';
import { PaginaLogin } from '@/modulos/login/PaginaLogin';
import { PaginaVerificar2fa } from '@/modulos/login/PaginaVerificar2fa';
import { PaginaEnCrm } from '@/modulos/login/PaginaEnCrm';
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
          <Route path="/verificar-2fa" element={<PaginaVerificar2fa />} />
          {/* Provisionales hasta login-2: se hacen en el CRM actual (mismas cuentas) */}
          <Route path="/recuperar-contrasena" element={<PaginaEnCrm titulo="Recuperar contraseña" icono="key-round" texto="Te enviaremos un enlace por correo para crear una contraseña nueva. Por ahora se pide desde el CRM actual." paginaCrm="recuperar-contrasena" boton="Recuperar en el CRM" />} />
          <Route path="/verificar-correo" element={<PaginaEnCrm titulo="Confirmar correo" icono="mail-check" texto="Confirma tu correo desde el CRM actual con el mismo enlace." paginaCrm="verificar-correo" boton="Confirmar en el CRM" />} />
          <Route element={<RequireAuth />}>
            <Route path="/cambiar-contrasena" element={<PaginaEnCrm titulo="Cambia tu contraseña" icono="key-round" texto="Debes cambiar tu contraseña para continuar. Por ahora se cambia en el CRM actual; después vuelve a entrar aquí." paginaCrm="cambiar-contrasena" boton="Cambiar en el CRM" conSesion />} />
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
