import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, EsperaSesion } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { FinDeNavegacion, Marco } from '@/marco/Marco';
import { PaginaPendiente } from '@/marco/PaginaPendiente';
import { RedirIndicaciones, RedirMedicoLegales } from '@/marco/Redirecciones';
import { prepintarMarco } from '@/marco/prepintado';
import { adelantarArranque } from '@/marco/arranque';
import { escucharErroresGlobales } from '@/lib/reportarError';
import { PaginaLogin } from '@/modulos/login/PaginaLogin';
import { MODULOS } from '@/modulos/registro';
import { Avisos, MenuContextual, iniciarTema } from '@/kit';
import './index.css';

/** Pantalla de turnos de la sala: fuera del marco y sin sesión con el enlace (/tv?t=…). */
// Pantallas de acceso secundarias (id-5): se cargan al abrirlas; el login va en la carga inicial.
const PaginaVerificar2fa = lazy(() => import('@/modulos/login/PaginaVerificar2fa').then((m) => ({ default: m.PaginaVerificar2fa })));
const PaginaEmpresa = lazy(() => import('./modulos/login/PaginaEmpresa').then((m) => ({ default: m.PaginaEmpresa })));
const PaginaCambiarContrasena = lazy(() => import('@/modulos/login/PaginaCambiarContrasena').then((m) => ({ default: m.PaginaCambiarContrasena })));
const PaginaRecuperar = lazy(() => import('@/modulos/login/PaginaRecuperar').then((m) => ({ default: m.PaginaRecuperar })));
const PaginaRestablecer = lazy(() => import('@/modulos/login/PaginaRestablecer').then((m) => ({ default: m.PaginaRestablecer })));
const PaginaVerificarCorreo = lazy(() => import('@/modulos/login/PaginaVerificarCorreo').then((m) => ({ default: m.PaginaVerificarCorreo })));
const PaginaTv = lazy(() => import('@/modulos/agenda/tv/PaginaTv'));
/** Panel principal en modo reunión o TV (dash-6): fuera del marco; con ?t= sin sesión mientras el enlace no venza. */
const PaginaPanelTv = lazy(() => import('@/modulos/inicio/tv/PaginaPanelTv'));
/** Validación pública del QR de recetas y órdenes. */
const PaginaValidar = lazy(() => import('@/modulos/docmed/validar/PaginaValidar'));
/** Validación pública del QR o código corto de los certificados. */
const PaginaValidarCert = lazy(() => import('@/modulos/certificados/validar/PaginaValidarCert'));
const PaginaValidarEval = lazy(() => import('@/modulos/evaluaciones/validar/PaginaValidarEval'));
/** Verificación pública del QR del informe radiológico. */
const PaginaValidarPacs = lazy(() => import('@/modulos/pacs/validar/PaginaValidarPacs'));
const PaginaValidarRs = lazy(() => import('@/modulos/reporte-salud/validar/PaginaValidarRs'));
/** Verificación pública del QR de los documentos médico-legales. */
const PaginaValidarDl = lazy(() => import('@/modulos/medicolegal/validar/PaginaValidarDl'));
const PaginaValidarFactura = lazy(() => import('@/modulos/ventas/validar/PaginaValidarFactura'));
// empresas-7: el portal de la empresa, con su propia sesión (enlace por correo), fuera del marco del CRM
const PaginaPortal = lazy(() => import('@/modulos/portal/PaginaPortal'));
const PaginaPortalEntrar = lazy(() => import('@/modulos/portal/PaginaPortalEntrar'));
/** Centro legal público (sl-3): sin sesión. */
const PaginaLegal = lazy(() => import('@/modulos/legal/PaginaLegal'));
/** Carnet para imprimir (con su QR): se descarga al abrirlo, no en la carga inicial (plan de rendimiento, fase 1). */
const PaginaCarnet = lazy(() => import('@/modulos/pacientes/carnet/PaginaCarnet').then((m) => ({ default: m.PaginaCarnet })));
const PaginaPos = lazy(() => import('@/modulos/pos/offline/EntradaPos')); // pos-3: con sesión o, sin internet, con PIN

iniciarTema(); // igual que theme-toggle.js del CRM, antes de pintar
// Tras publicar una versión nueva, una pestaña abierta pide piezas que ya no existen («Failed to fetch dynamically
// imported module»): se recarga una vez para traer la versión nueva (no en bucle: una vez cada 30 s como máximo).
window.addEventListener('vite:preloadError', (ev) => {
  if (!navigator.onLine) return; // sin red no es una versión nueva: recargar perdería lo que se está haciendo (POS sin conexión)
  try { const t = Number(sessionStorage.getItem('ecoRecargaVersion') ?? 0); if (Date.now() - t < 30_000) return; sessionStorage.setItem('ecoRecargaVersion', String(Date.now())); } catch { /* sin almacenamiento */ }
  ev.preventDefault(); window.location.reload();
});
escucharErroresGlobales(); // auditoría de carga #5: errores fuera de React a la API
prepintarMarco(); // preferencias de «Personalizar», corriente de fondo y menú sin animación al cargar
adelantarArranque(); // la pantalla abierta y sus datos, en paralelo con la sesión (plan de rendimiento, fase 1)


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <EsperaSesion>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PaginaLogin />} />
          <Route path="/tv" element={<Suspense fallback={null}><PaginaTv /></Suspense>} />
          <Route path="/panel-tv" element={<Suspense fallback={null}><PaginaPanelTv /></Suspense>} />
          <Route path="/pos" element={<Suspense fallback={null}><PaginaPos /></Suspense>} />
          <Route path="/validar/indicacion" element={<Suspense fallback={null}><PaginaValidar /></Suspense>} />
          <Route path="/validar/certificado" element={<Suspense fallback={null}><PaginaValidarCert /></Suspense>} />
          <Route path="/validar/evaluacion" element={<Suspense fallback={null}><PaginaValidarEval /></Suspense>} />
          <Route path="/validar/pacs" element={<Suspense fallback={null}><PaginaValidarPacs /></Suspense>} />
          <Route path="/validar/reporte-salud" element={<Suspense fallback={null}><PaginaValidarRs /></Suspense>} />
          <Route path="/validar/medico-legal" element={<Suspense fallback={null}><PaginaValidarDl /></Suspense>} />
          <Route path="/validar/factura" element={<Suspense fallback={null}><PaginaValidarFactura /></Suspense>} />
          <Route path="/portal" element={<Suspense fallback={null}><PaginaPortal /></Suspense>} />
          <Route path="/portal/entrar" element={<Suspense fallback={null}><PaginaPortalEntrar /></Suspense>} />
          <Route path="/privacidad" element={<Suspense fallback={null}><PaginaLegal /></Suspense>} />
          <Route path="/legal" element={<Suspense fallback={null}><PaginaLegal /></Suspense>} />
          <Route path="/verificar-2fa" element={<Suspense fallback={null}><PaginaVerificar2fa /></Suspense>} />
          <Route path="/recuperar-contrasena" element={<Suspense fallback={null}><PaginaRecuperar /></Suspense>} />
          <Route path="/restablecer-contrasena" element={<Suspense fallback={null}><PaginaRestablecer /></Suspense>} />
          <Route path="/verificar-correo" element={<Suspense fallback={null}><PaginaVerificarCorreo /></Suspense>} />
          <Route element={<RequireAuth />}>
            <Route path="/cambiar-contrasena" element={<Suspense fallback={null}><PaginaCambiarContrasena /></Suspense>} />
            <Route path="/empresa" element={<Suspense fallback={null}><PaginaEmpresa /></Suspense>} />
            {/* Documentos para imprimir: fuera del marco del CRM */}
            <Route element={<RequireAuth permiso="puede_ver_pacientes" />}>
              <Route path="/pacientes/carnet" element={<Suspense fallback={null}><PaginaCarnet /></Suspense>} />
            </Route>
            <Route element={<Marco />}>
              {/* Rutas generadas desde src/modulos/registro.ts, cada una con su permiso */}
              {MODULOS.map(({ ruta, permiso, soloSuperadmin, Pagina }) => (
                <Route key={ruta} element={<RequireAuth permiso={permiso} soloSuperadmin={soloSuperadmin} />}>
                  <Route
                    path={ruta}
                    element={
                      <Suspense fallback={<EsqueletoModulo />}>
                        <Pagina />
                        <FinDeNavegacion />
                      </Suspense>
                    }
                  />
                </Route>
              ))}
              {/* Rutas viejas del menú → las nuevas de Documentos médicos */}
              <Route path="/indicaciones" element={<RedirIndicaciones />} />
              <Route path="/documentos_legales" element={<RedirMedicoLegales />} />
              <Route path="/documentos-legales" element={<RedirMedicoLegales />} />
              {/* S8 (RES-017): /finanzas no es un módulo; lleva a Reportes › Finanzas en vez de caer en el Inicio sin avisar */}
              <Route path="/finanzas" element={<Navigate to="/reportes?tab=finanzas" replace />} />
              {/* Módulos del menú que aún no se migraron: aviso con el enlace al CRM actual */}
              <Route path="*" element={<><PaginaPendiente /><FinDeNavegacion /></>} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </EsperaSesion>
      <Avisos />
      <MenuContextual />
    </AuthProvider>
  </StrictMode>,
);
